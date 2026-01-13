-- Add moderator role to user Kullevo
INSERT INTO public.user_roles (user_id, role) 
VALUES ('22d8588f-1127-494b-8d31-919f19f7adc0', 'moderator')
ON CONFLICT (user_id, role) DO NOTHING;