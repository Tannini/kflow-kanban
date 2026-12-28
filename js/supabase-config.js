/* ==========================================================================
   Kflow Supabase Config
   La URL y la publishable key son públicas y pueden viajar con el frontend.
   La seguridad de escritura se aplica con RLS en Supabase.
   NUNCA pongas la service_role key en el navegador.
   ========================================================================== */

window.KFLOW_SUPABASE_CONFIG = {
  url: "https://fuqeammxnrpuhccvoqqx.supabase.co",
  // Supabase publishable keys are intended for browser apps. RLS controls edits.
  anonKey: "sb_publishable_AYOzATPiCWsu-pVvm2fTSg_fRCZk94q"
};
