import { assertRenderableIr } from './_renderer-common.js';

import {xmlEscape,zipStored} from '../../../assets/customer-ui/js/surfaces/dar-package.js';

function paragraph(text,bold=false){ return `<w:p><w:r>${bold?'<w:rPr><w:b/></w:rPr>':''}<w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r></w:p>`; }

export function renderDarDocx(ir){
  assertRenderableIr(ir);
  const body=[];
  body.push(paragraph(`${ir.documentType} — ${ir.jurisdiction ?? 'UNSPECIFIED'}`,true));
  for(const section of ir.sections){
    body.push(paragraph(`${section.clauseId} @ ${section.clauseVersion}`,true));
    for(const line of String(section.renderText).split(/\r?\n/)) body.push(paragraph(line));
  }
  body.push('<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>');
  const documentXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join('')}</w:body></w:document>`;
  const contentTypes='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
  const rels='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
  return Buffer.from(zipStored([['[Content_Types].xml',contentTypes],['_rels/.rels',rels],['word/document.xml',documentXml]]));
}

export default Object.freeze({ renderDarDocx });
