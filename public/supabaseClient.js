// Browser Supabase client — reads credentials from global env variables
// Set these before loading this script, or edit the fallback placeholders.
(function () {
  var url = window.__SUPABASE_URL__ || 'https://kjhxsvjvuqikrxdmimmb.supabase.co';
  var anonKey = window.__SUPABASE_ANON_KEY__ || 'sb_publishable_gIfm2oWtBmy6ZNj9IVBTHQ_igcVVtMH';

  if (!url || url === 'https://kjhxsvjvuqikrxdmimmb.supabase.co' || !anonKey || anonKey === 'sb_publishable_gIfm2oWtBmy6ZNj9IVBTHQ_igcVVtMH') {
    console.error(
      'Supabase credentials missing. Define __SUPABASE_URL__ and __SUPABASE_ANON_KEY__ ' +
      'on window before this script, or edit public/supabaseClient.js.'
    );
  }

  window.supabaseClient = window.supabase.createClient(url, anonKey);
})();