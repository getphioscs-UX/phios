// Finite capability for the existing self-person owner. No SQL or owner IDs come from the browser.
const queries=new Map([
 ['SELECT * FROM account_person_versions WHERE owner_account_id=? AND person_id=? ORDER BY version DESC LIMIT 1',false],
 ['SELECT p.* FROM account_person_versions p WHERE p.owner_account_id=? AND p.version=(SELECT MAX(v.version) FROM account_person_versions v WHERE v.person_id=p.person_id) ORDER BY p.updated_at DESC LIMIT 100',false],
 ['INSERT INTO account_person_versions(person_id,owner_account_id,version,ciphertext,iv,digest,prior_digest,created_at,updated_at) SELECT ?,?,?,?,?,?,?,?,? WHERE COALESCE((SELECT MAX(version) FROM account_person_versions WHERE person_id=?),0)=?',true]
]);
export function isolatedPersonDatabase(db){
 const deny=()=>{throw Object.assign(Error('ISOLATED_PERSON_SQL_DENIED'),{status:503});};
 const project=(s,write)=>{const p=Object.create(null);p.bind=(...v)=>project(s.bind(...v),write);for(const m of ['first','all','raw'])p[m]=write?deny:(...v)=>s[m](...v);p.run=write?(...v)=>s.run(...v):deny;return Object.freeze(p);};
 const cap=Object.create(null);cap.prepare=sql=>{const n=String(sql).trim().replace(/\s+/g,' ');if(!queries.has(n))return deny();return project(db.prepare(sql),queries.get(n));};for(const m of ['batch','exec','dump','withSession'])cap[m]=deny;return Object.freeze(cap);
}
