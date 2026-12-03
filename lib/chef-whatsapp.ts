import {createHash,createHmac,timingSafeEqual} from 'node:crypto';

export function createDigest(secret:string,value:string) {
  return createHmac('sha256',secret).update(value).digest('hex');
}

export function equalSecret(given:string,expected:string) {
  const hash=(value:string)=>createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(given),hash(expected));
}

export function formatChefReply(text:string) {
  return text.replace(/[ \t]*\(\s*id\s*[:#]?\s*\d+\s*\)/gi,'').trim()
    .split(/\n{2,}/)
    .map(paragraph=>{
      // Older model responses can put an entire list on one line separated by semicolons.
      const entries=paragraph.split(/;\s*(?=\p{L})/u);
      if(entries.length<3 || paragraph.includes('\n'))return paragraph;
      const intro=entries[0].match(/^(.{1,85}):\s+(.+)$/);
      if(intro)entries[0]=intro[2];
      const last=entries.length-1;
      const closing=entries[last].match(/^(.+?[.!?])\s+((?:Confirme|Confira|Em caso|Se (?:quiser|tiver|você)|Para (?:alergias|restrições)).+)$/i);
      if(closing)entries[last]=closing[1];
      const bullets=entries.map(entry=>'• '+entry.trim().replace(/^[•*-]\s+/,'')).join('\n');
      return [intro?.[1],bullets,closing?.[2]].filter(Boolean).join('\n\n');
    }).join('\n\n');
}
