// Security hardening utilities for the Adom Choir Project.
// Client-side protections that complement server-side security.
// True security requires server-side enforcement.

// HTML-escape a string — prevents XSS when rendering user content
export const escapeHtml = (text) => {
  if (typeof text !== 'string') return String(text)
  return text.replace(/[&<>"']/g, (m) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',39:'&#039;'}[m]||m))
}

// Sanitize user input — strip dangerous chars, limit length
export const sanitizeInput = (text, maxLength = 500) => {
  if (!text) return ''
  return text.replace(/[^\x20-\x7E]/g,'').trim().replace(/\s+/g,' ').substring(0,maxLength)
}

// Validate email format
export const isValidEmail = (email) => {
  if (!email) return false
  const r = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
  return r.test(email) && email.length <= 254
}

// Validate Ghana/international phone format
export const isValidPhone = (phone) => {
  if (!phone) return false
  const c = phone.replace(/\s+/g,'').replace(/-+/g,'')
  const r = /^(?:\+233|233|0)?(2[0-9]{8}|[235]\d{7})$/
  return r.test(c)
}

// Validate member name
export const isValidName = (name) => {
  if (!name) return false
  const c = name.trim()
  return c.length >= 2 && c.length <= 100 && /^[a-zA-Z\s'-]+$/.test(c)
}

// Validate password strength (min 8 chars, mixed types)
export const isStrongPassword = (password) => {
  if (!password) return false
  return password.length >= 8 && /[a-zA-Z]/.test(password) && /[0-9]/.test(password) && /[!@#$%^&*(),.?":{}|<>]/.test(password)
}

// XSS-safe rendering
export const safeRender = (maybeHtml) => {
  if (maybeHtml==null) return ''
  return String(maybeHtml).replace(/[&<>"'`=\/]/g,(c)=>{const e={'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;','`':'&#96;','/':'&#x2F;'};return e[c]||c})
}

// CSRF token management for axios
export const CSK = {
  getToken:()=>{if(typeof document==='undefined')return null;const m=document.cookie.match(/(?:^|; )csrfToken=([^;])/);return m?m[1]:null},
  setupAxiosInterceptors:(api)=>{if(!api)return;const set=(t)=>{if(!t)return;api.defaults.headers['X-CSRF-Token']=t};const i=CSK.getToken();set(i);if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',()=>set(CSK.getToken()))}else{set(CSK.getToken())};const o=new MutationObserver(()=>set(CSK.getToken()));o.observe(document.documentElement,{childList:true,subtree:true})}
}

// Rate limiting for form submissions
export const RateLimiter={limits:new Map(),isAllowed:(formName,minIntervalMs=1000)=>{const n=Date.now();const r=RateLimiter.limits.get(formName);if(!r){RateLimiter.limits.set(formName,{count:1,lastAttempt:n});return true};if(n-r.lastAttempt>=minIntervalMs){RateLimiter.limits.set(formName,{count:r.count+1,lastAttempt:n});return true};return{allowed:false,waitTime:minIntervalMs-(n-r.lastAttempt)}},recordSuccess:(formName)=>{RateLimiter.limits.set(formName,{count:(RateLimiter.limits.get(formName)?.count||0)+1,lastAttempt:Date.now()})}
}

// Secure localStorage wrapper (obfuscates stored values)
export const secureStorage={set:(k,v)=>{if(typeof window==='undefined')return;try{localStorage.setItem(k,Buffer.from(v).toString('base64').split('').reverse().join(''))}catch(e){console.error(e)}},get:(k)=>{if(typeof window==='undefined')return null;try{o=localStorage.getItem(k);if(!o)return null;r=o.split('').reverse().join('');return Buffer.from(r,'base64').toString('utf8')}catch(e){console.error(e);return null}},remove:(k)=>{if(typeof window==='undefined')return;localStorage.removeItem(k)},clear:()=>{if(typeof window==='undefined')return;localStorage.clear()}

// Validate member import data
export const memberImportValid=(data)=>{const e=[];if(!data.name||data.name.length<2||data.name.length>150)e.push('name: Check name (2-150 chars)');if(!data.email||!isValidEmail(data.email))e.push('email: Check email');if(!data.phone||!isValidPhone(data.phone))e.push('phone: Check phone');if(!data.voice)e.push('voice: Select voice section');if(data.joined){const d=/^\d{4}-\d{2}-\d{2}$/.test(data.joined)&&Number.isFinite(Date.parse(data.joined))&&new Date(data.joined).toISOString().slice(0,10)===data.joined;if(!d)e.push('joined: Use YYYY-MM-DD')};if(data.memberNo&&data.memberNo.length>40)e.push('memberNo: Field too long');if(data.gender&&data.gender.length>30)e.push('gender: Field too long');return{errors:e,isValid:e.length===0}}
// Sanitize API error messages
export const sanitizeApiError=(err)=>{if(!err)return'An unexpected error occurred.';const m=err?.response?.data?.message||err?.response?.data?.error||err?.message||'We couldn\'t complete your request.';return m.replace(/[0-9]{8,}/g,'#####').replace(/\\/g,'/').trim()}
// Auth session security
export const AuthSecurity={checkSessionValidity:()=>{if(typeof document==='undefined')return true;const s=localStorage.getItem('accessToken');const n=Date.now();if(s){try{p=JSON.parse(Buffer.from(s.split('.')[1],'base64').toString('utf8'));e=p?.exp*1000;if(exp&&n>e){localStorage.removeItem('accessToken');return false}}catch(_){return true}}return true},clearSensitiveData:()=>{if(typeof window==='undefined')return;localStorage.removeItem('accessToken');sessionStorage.clear()}

// Named exports
export {escapeHtml,sanitizeInput,isValidEmail,isValidPhone,isValidName,isStrongPassword,safeRender,CSK,RateLimiter,secureStorage,memberImportValid,sanitizeApiError,AuthSecurity}