DROP TRIGGER IF EXISTS sync_lead_status_to_pipeline_trigger ON public.leads;

CREATE TRIGGER sync_lead_status_to_pipeline_trigger
AFTER INSERT OR UPDATE OF status ON public.leads
FOR EACH ROW
EXECUTE FUNCTION public.sync_lead_status_to_pipeline();

INSERT INTO public.discovery_calls (lead_id, name, phone, email, status, source, notes)
SELECT
  l.id,
  l.name,
  COALESCE(l.whatsapp_phone, l.phone),
  l.email,
  CASE WHEN l.status = 'discovery_completed' THEN 'completed' ELSE 'scheduled' END,
  COALESCE(l.source, 'whatsapp'),
  l.notes
FROM public.leads l
WHERE l.status IN ('discovery_scheduled', 'discovery_completed')
  AND NOT EXISTS (
    SELECT 1 FROM public.discovery_calls d WHERE d.lead_id = l.id
  );