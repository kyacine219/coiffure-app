// Browser Supabase client — reads credentials from global env variables
// Set these before loading this script, or edit the fallback placeholders.
(function () {
  var url = window.__SUPABASE_URL__ || 'https://your-project.supabase.co';
  var anonKey = window.__SUPABASE_ANON_KEY__ || 'your-anon-key';

  if (!url || url === 'https://your-project.supabase.co' || !anonKey || anonKey === 'your-anon-key') {
    console.error(
      'Supabase credentials missing. Define __SUPABASE_URL__ and __SUPABASE_ANON_KEY__ ' +
      'on window before this script, or edit public/supabaseClient.js.'
    );
  }

  window.supabaseClient = window.supabase.createClient(url, anonKey);
})();