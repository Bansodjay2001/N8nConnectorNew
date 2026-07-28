
CREATE OR REPLACE FUNCTION public.sync_lead_status_to_pipeline()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Discovery scheduled/completed → ensure a discovery_calls row exists (create or update)
  IF NEW.status IN ('discovery_scheduled', 'discovery_completed', 'discovery_rescheduled') THEN
    IF EXISTS (SELECT 1 FROM public.discovery_calls WHERE lead_id = NEW.id) THEN
      UPDATE public.discovery_calls
      SET
        scheduled_at = COALESCE(NEW.scheduled_at, scheduled_at),
        status = CASE
          WHEN NEW.status = 'discovery_completed' THEN 'completed'
          WHEN NEW.status = 'discovery_rescheduled' THEN 'scheduled'
          ELSE 'scheduled'
        END,
        updated_at = now()
      WHERE lead_id = NEW.id;
    ELSE
      INSERT INTO public.discovery_calls (lead_id, name, phone, email, scheduled_at, status, source, notes)
      VALUES (
        NEW.id,
        NEW.name,
        COALESCE(NEW.whatsapp_phone, NEW.phone),
        NEW.email,
        NEW.scheduled_at,
        CASE WHEN NEW.status = 'discovery_completed' THEN 'completed' ELSE 'scheduled' END,
        COALESCE(NEW.source, 'whatsapp'),
        NEW.notes
      );
    END IF;
  END IF;

  -- Cancelled lead → cancel the linked discovery call
  IF NEW.status IN ('cancelled', 'discovery_cancelled') THEN
    UPDATE public.discovery_calls
    SET status = 'cancelled', updated_at = now()
    WHERE lead_id = NEW.id AND status <> 'completed';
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
$function$;

-- Add scheduled_at column to leads if it does not exist (used by trigger + reschedule endpoint)
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ;
