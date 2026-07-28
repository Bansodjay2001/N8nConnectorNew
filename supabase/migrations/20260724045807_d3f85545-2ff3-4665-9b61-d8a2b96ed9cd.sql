
CREATE OR REPLACE FUNCTION public.sync_lead_status_to_pipeline()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Discovery scheduled → ensure a discovery_calls row exists for this lead
  IF NEW.status IN ('discovery_scheduled', 'discovery_completed')
     AND NOT EXISTS (SELECT 1 FROM public.discovery_calls WHERE lead_id = NEW.id)
  THEN
    INSERT INTO public.discovery_calls (lead_id, name, phone, email, status, source, notes)
    VALUES (
      NEW.id,
      NEW.name,
      COALESCE(NEW.whatsapp_phone, NEW.phone),
      NEW.email,
      CASE WHEN NEW.status = 'discovery_completed' THEN 'completed' ELSE 'scheduled' END,
      COALESCE(NEW.source, 'whatsapp'),
      NEW.notes
    );
  END IF;

  -- Converted → ensure a client row exists for this lead
  IF NEW.status = 'converted'
     AND NOT EXISTS (SELECT 1 FROM public.clients WHERE lead_id = NEW.id)
  THEN
    INSERT INTO public.clients (lead_id, name, phone, email, goal, current_weight, target_weight, status, notes)
    VALUES (
      NEW.id,
      COALESCE(NEW.name, 'New client'),
      COALESCE(NEW.whatsapp_phone, NEW.phone),
      NEW.email,
      NEW.goal,
      NEW.current_weight,
      NEW.target_weight,
      'active',
      NEW.notes
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_lead_status_ins ON public.leads;
DROP TRIGGER IF EXISTS trg_sync_lead_status_upd ON public.leads;

CREATE TRIGGER trg_sync_lead_status_ins
AFTER INSERT ON public.leads
FOR EACH ROW EXECUTE FUNCTION public.sync_lead_status_to_pipeline();

CREATE TRIGGER trg_sync_lead_status_upd
AFTER UPDATE OF status ON public.leads
FOR EACH ROW
WHEN (NEW.status IS DISTINCT FROM OLD.status)
EXECUTE FUNCTION public.sync_lead_status_to_pipeline();

-- Backfill existing leads
INSERT INTO public.discovery_calls (lead_id, name, phone, email, status, source, notes)
SELECT l.id, l.name, COALESCE(l.whatsapp_phone, l.phone), l.email,
       CASE WHEN l.status = 'discovery_completed' THEN 'completed' ELSE 'scheduled' END,
       COALESCE(l.source, 'whatsapp'), l.notes
FROM public.leads l
WHERE l.status IN ('discovery_scheduled', 'discovery_completed')
  AND NOT EXISTS (SELECT 1 FROM public.discovery_calls d WHERE d.lead_id = l.id);

INSERT INTO public.clients (lead_id, name, phone, email, goal, current_weight, target_weight, status, notes)
SELECT l.id, COALESCE(l.name, 'New client'), COALESCE(l.whatsapp_phone, l.phone), l.email,
       l.goal, l.current_weight, l.target_weight, 'active', l.notes
FROM public.leads l
WHERE l.status = 'converted'
  AND NOT EXISTS (SELECT 1 FROM public.clients c WHERE c.lead_id = l.id);
