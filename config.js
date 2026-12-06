// Supabase project used for shop accounts and password-reset emails.
// url: the Project URL (https://xxxx.supabase.co). anonKey: the publishable / anon public key.
// Both are meant to be used in the browser. Never put the service_role or secret key here.
// Leave them empty to keep accounts in this browser only (Forgot password then says email isn't set up).
window.KK_SUPABASE = window.KK_SUPABASE || {
  url: "",
  anonKey: "",
};
