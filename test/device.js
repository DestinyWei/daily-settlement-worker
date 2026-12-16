import {generateKeyPairSync,sign,randomBytes,createHash} from 'node:crypto';
import {isoCBOR} from '@simplewebauthn/server/helpers';
const b=v=>Buffer.from(v).toString('base64url');
const h=v=>createHash('sha256').update(v).digest();
export function device(origin){
 const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'P-256'});
 const {x,y}=publicKey.export({format:'jwk'});
 const pub=b(isoCBOR.encode(new Map([[1,2],[3,-7],[-1,1],[-2,new Uint8Array(Buffer.from(x,'base64url'))],[-3,new Uint8Array(Buffer.from(y,'base64url'))]])));
 const id=b(randomBytes(32));
 const pin=['v3',b(origin),id,pub,b(randomBytes(32))].join('.');
 return {pin,assertion({nonce,expires,challenge},flags=5){
  const auth=Buffer.concat([h(new URL(origin).hostname),Buffer.from([flags,0,0,0,0])]);
  const client=Buffer.from(JSON.stringify({type:'webauthn.get',origin,challenge}));
  const signature=sign('sha256',Buffer.concat([auth,h(client)]),privateKey);
  return {nonce,expires,credential:{type:'public-key',rawId:id,id,response:{clientDataJSON:b(client),authenticatorData:b(auth),signature:b(signature)}}};
 }};
}
