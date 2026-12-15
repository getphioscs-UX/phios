import {enqueueBookPublication} from './book-publication-transport-r1.js';
import { BOOK_ONE_PRODUCT } from './book-product-registry.js';
import {
  decryptSensitive,
  sha256Hex,
  hmacHex
} from './commerce-crypto.js';
import {
  currentBookWatermarkJob,
  ownedCommerceBook,
  readOwnedBookWatermarkJob,
  privateBookWatermarkOutputMatches,
  bookWatermarkDispatchPayload,
  deliveryRecordForPurchase,
  issueDownloadToken,
  markWatermarkFailed,
  markWatermarkProcessing,
  markWatermarkReady,
  updateDeliveryStatus,
  watermarkJobForPurchase
} from './book-commerce-store.js';

async function signedServiceRequest({
  env,
  path,
  payload,
  fetcher = fetch
}) {
  const base = String(env.BOOK_WATERMARK_SERVICE_URL || '').replace(/\/+$/, '');
  const token = String(env.BOOK_WATERMARK_SERVICE_TOKEN || '');
  if (!base || !token) {
    throw Object.assign(new Error('Watermark service is not configured.'), {
      code: 'watermark_service_not_configured'
    });
  }
  const body = JSON.stringify(payload);
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = await hmacHex(
    token,
    `${timestamp}.${body}`,
    'watermark-service'
  );
  return fetcher(`${base}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-phios-timestamp': String(timestamp),
      'x-phios-signature': signature
    },
    body
  });
}

export async function dispatchWatermark({
  env,
  purchaseId,
  origin,
  fetcher = fetch,
  clock = Date.now
}) {
  const job = await watermarkJobForPurchase(env, purchaseId);
  if (!job) throw new Error('Watermark job was not created.');
  if (job.job_status === 'completed') return { status: 'completed', job };
  if (job.job_status === 'processing') {
    // A completed private object may survive a lost service response or process
    // restart. Recover only this persisted, still-entitled purchase; never
    // re-render, issue another purchase or guess that unfinished work succeeded.
    const current=await currentBookWatermarkJob(env,job.watermark_job_id,clock);
    if(current){const watermark=JSON.parse(await decryptSensitive(current.watermark_payload_ciphertext,env.BOOK_ACCESS_TOKEN_SECRET)),b=watermark.bookPdf;
      if(b){const head=await env.BOOKS?.head?.(current.destination_object_key),m=head?.customMetadata||{};
        if(head?.httpMetadata?.contentType==='application/pdf'&&m.productId===b.productId&&m.language===b.language&&m.sourceSha256===b.sourceSha256&&m.purchaseId===current.purchase_id&&Number(m.pageCount)===b.pageCount&&m.watermarkVersion==='PHIOS_BOOK_PRIVATE_WATERMARK_R1'&&m.ownerBindingDigest===await sha256Hex(current.customer_id)&&/^[a-f0-9]{64}$/.test(m.contentSha256||'')){
          await markWatermarkReady({env,watermarkJobId:job.watermark_job_id,destinationObjectKey:current.destination_object_key,clock});return {status:'completed',job,recoveredPrivateObject:true};
        }
      }
    }
    return { status: 'processing', job };
  }

  const claimed=await markWatermarkProcessing(env, job.watermark_job_id, clock);
  if(!claimed)return {status:'processing',job};
  const watermark = JSON.parse(await decryptSensitive(
    job.watermark_payload_ciphertext,
    env.BOOK_ACCESS_TOKEN_SECRET
  ));

  if(env.PHIOS_BOOK_PUBLICATION_TRANSPORT==='QUEUE_BROWSER_R1'&&watermark.bookPdf){
    try{return await enqueueBookPublication(env,job.watermark_job_id);}
    catch(error){await markWatermarkFailed({env,watermarkJobId:job.watermark_job_id,errorCode:error.code||'BOOK_PUBLICATION_ENQUEUE_FAILED',clock});throw error;}
  }

  let response;
  try {
    response = await signedServiceRequest({
      env,
      path: '/jobs',
      payload: bookWatermarkDispatchPayload({job,watermark},env.PHIOS_PUBLIC_ORIGIN||origin),
      fetcher
    });
  } catch (error) {
    await markWatermarkFailed({
      env,
      watermarkJobId: job.watermark_job_id,
      errorCode: error?.code || 'watermark_dispatch_failed',
      clock
    });
    throw error;
  }

  let payload = {};
  try {
    payload = await response.json();
  } catch {
    // Status validation below is authoritative.
  }
  if (!response.ok) {
    await markWatermarkFailed({
      env,
      watermarkJobId: job.watermark_job_id,
      errorCode: 'watermark_service_rejected',
      clock
    });
    throw new Error('Watermark service rejected the job.');
  }

  if (payload.status === 'completed') {
    const destination = String(
      payload.destinationObjectKey || job.destination_object_key
    );
    if (destination !== job.destination_object_key) {
      throw new Error('Watermark service returned an unexpected object key.');
    }
    const object = await env.BOOKS.head(destination);
    if (!object) throw new Error('Watermarked PDF was not found in private R2.');
    await markWatermarkReady({
      env,
      watermarkJobId: job.watermark_job_id,
      destinationObjectKey: destination,
      clock
    });
    return { status: 'completed', job: { ...job, destination_object_key: destination } };
  }
  return { status: 'processing', job };
}

// Customer-initiated recovery uses the original paid purchase, job and private
// rendition. It never creates an order, renews an entitlement or resets money.
export async function checkOwnedBookDelivery({env,customerId,productId,origin,clock=Date.now}) {
 const fail=(code,status=409)=>{throw Object.assign(Error(code),{code,status});};
 const owned=await ownedCommerceBook(env,customerId,productId);if(!owned)fail('book_access_required',403);
 if(owned.watermark_status==='ready'&&owned.watermarked_object_key)return{status:'completed'};
 if(env.PHIOS_D1_MAINTENANCE_MODE!=='OFF'||env.PHIOS_BOOK_PUBLICATION_TRANSPORT!=='QUEUE_BROWSER_R1')fail('BOOK_DELIVERY_RECOVERY_UNAVAILABLE',503);
 const row=await env.RUNTIME_DB.prepare('SELECT watermark_job_id FROM commerce_watermark_jobs WHERE entitlement_id=?1 LIMIT 1').bind(owned.entitlement_id).first();
 const current=await readOwnedBookWatermarkJob(env,row?.watermark_job_id,clock),job=current.job;
 if(job.customer_id!==customerId||job.product_id!==productId||job.entitlement_id!==owned.entitlement_id)fail('book_access_required',403);
 const object=await env.BOOKS.head(job.destination_object_key),checksum=object?.checksums?.sha256;
 const hash=typeof checksum==='string'?checksum.toLowerCase():checksum?[...new Uint8Array(checksum)].map(x=>x.toString(16).padStart(2,'0')).join(''):null;
 if(privateBookWatermarkOutputMatches(object,current)&&hash===object.customMetadata.contentSha256){
  const still=await readOwnedBookWatermarkJob(env,job.watermark_job_id,clock);if(still.job.customer_id!==customerId)fail('book_access_required',403);
  await markWatermarkReady({env,watermarkJobId:job.watermark_job_id,destinationObjectKey:job.destination_object_key,clock});return{status:'completed',recoveredPrivateObject:true};
 }
 if(job.job_status==='completed')fail('BOOK_DELIVERY_PRIVATE_FILE_UNAVAILABLE',503);
 const now=clock(),age=now-Date.parse(job.updated_at);if(!Number.isFinite(age)||age<60000)return{status:'processing'};
 const lockObject=await env.BOOKS.get('private/books/jobs/'+job.watermark_job_id+'/publication-lock.json'),lock=lockObject?await lockObject.json():null;
 if(lock?.phase==='OPEN'&&Number(lock.expiresAt)>now)return{status:'processing'};
 if(job.attempt_count>=3)fail('BOOK_DELIVERY_SUPPORT_REQUIRED',503);
 if(job.job_status==='processing'){
  if(age<300000)return{status:'processing'};
  const result=await env.RUNTIME_DB.prepare("UPDATE commerce_watermark_jobs SET job_status='failed',last_error_code='CUSTOMER_REQUESTED_EXPIRED_JOB_RECOVERY',updated_at=?3 WHERE watermark_job_id=?1 AND job_status='processing' AND updated_at=?2 AND attempt_count<3").bind(job.watermark_job_id,job.updated_at,new Date(now).toISOString()).run();
  if(!(result.meta?.changes??result.changes))return{status:'processing'};
 }
 // This dispatcher performs the existing atomic pending/failed claim. Concurrent
 // clicks cannot schedule a second render; the Worker also holds an R2 lease.
 return dispatchWatermark({env,purchaseId:job.purchase_id,origin,clock});
}

function receiptEmail({ receipt, downloadUrl, name }) {
  const greeting = name ? `Hello ${name},` : 'Hello,';
  const text = [
    greeting,
    '',
    `Your payment for ${receipt.productTitle} was received.`,
    `Receipt: ${receipt.receiptNumber}`,
    `Amount: ${receipt.displayAmount} ${receipt.currency}`,
    '',
    'Your purchaser-watermarked PDF is ready. The secure link expires in 72 hours and permits up to 3 downloads:',
    downloadUrl,
    '',
    'This copy is licensed to the purchaser for personal use only.',
    'PHI OS'
  ].join('\n');
  const escape = value => String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const html = `
    <p>${escape(greeting)}</p>
    <p>Your payment for <strong>${escape(receipt.productTitle)}</strong> was received.</p>
    <p>Receipt: <strong>${escape(receipt.receiptNumber)}</strong><br>
    Amount: <strong>${escape(receipt.displayAmount)} ${escape(receipt.currency)}</strong></p>
    <p>Your purchaser-watermarked PDF is ready. This secure link expires in
    72 hours and permits up to 3 downloads.</p>
    <p><a href="${escape(downloadUrl)}">Download your Book I PDF</a></p>
    <p>This copy is licensed to the purchaser for personal use only.</p>
    <p>PHI OS</p>
  `;
  return { text, html };
}

export async function sendReceiptAndDelivery({
  env,
  purchaseId,
  origin,
  fetcher = fetch,
  clock = Date.now
}) {
  const record = await deliveryRecordForPurchase(env, purchaseId);
  if (!record) throw new Error('Purchase delivery record is missing.');
  if (record.delivery_status === 'sent') return { status: 'sent', replay: true };
  if (
    record.purchase_state !== 'purchased' ||
    record.entitlement_status !== 'active' ||
    record.watermark_status !== 'ready'
  ) {
    return { status: 'pending', reason: 'watermark_or_entitlement_not_ready' };
  }

  const apiKey = String(env.RESEND_API_KEY || '');
  const from = String(env.BOOK_RECEIPT_FROM_EMAIL || '');
  if (!apiKey.startsWith('re_') || !from.includes('@')) {
    return { status: 'pending', reason: 'receipt_sender_not_configured' };
  }
  const secret = env.BOOK_ACCESS_TOKEN_SECRET;
  const email = await decryptSensitive(record.buyer_email_ciphertext, secret);
  const name = record.buyer_name_ciphertext
    ? await decryptSensitive(record.buyer_name_ciphertext, secret)
    : '';
  const token = await issueDownloadToken({
    env,
    entitlementId: record.entitlement_id,
    purpose: 'delivery_email',
    lifetimeSeconds: BOOK_ONE_PRODUCT.emailTokenLifetimeSeconds,
    maxUses: BOOK_ONE_PRODUCT.emailTokenMaxUses,
    clock
  });
  const downloadUrl =
    `${origin}/api/book-one-download?token=${encodeURIComponent(token.rawToken)}`;
  const content = receiptEmail({
    receipt: JSON.parse(record.receipt_json),
    downloadUrl,
    name
  });

  let response;
  try {
    response = await fetcher('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiKey}`,
        'content-type': 'application/json',
        'idempotency-key': `book-delivery/${purchaseId}`
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: `PHI OS receipt ${record.receipt_number} and Book I delivery`,
        text: content.text,
        html: content.html
      })
    });
  } catch {
    await updateDeliveryStatus({
      env,
      purchaseId,
      status: 'failed',
      errorCode: 'receipt_provider_unreachable',
      clock
    });
    throw new Error('Receipt provider could not be reached.');
  }

  let payload = {};
  try {
    payload = await response.json();
  } catch {
    // The normalized status below remains authoritative.
  }
  if (!response.ok || !payload.id) {
    await updateDeliveryStatus({
      env,
      purchaseId,
      status: 'failed',
      errorCode: 'receipt_provider_rejected',
      clock
    });
    throw new Error('Receipt provider rejected the message.');
  }
  await updateDeliveryStatus({
    env,
    purchaseId,
    status: 'sent',
    providerMessageId: payload.id,
    clock
  });
  return { status: 'sent', providerMessageId: payload.id };
}
