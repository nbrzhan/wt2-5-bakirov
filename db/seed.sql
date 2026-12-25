BEGIN;
INSERT INTO venues(id,city,name) VALUES
  ('bb000000-0000-4000-8000-000000000001', 'Almaty', 'First President Park'),
  ('bb000000-0000-4000-8000-000000000002', 'Almaty', 'Motor Club'),
  ('bb000000-0000-4000-8000-000000000003', 'Almaty', 'Kok Tobe'),
  ('bb000000-0000-4000-8000-000000000004', 'Astana', 'Kazakhstan Central Concert Hall'),
  ('bb000000-0000-4000-8000-000000000005', 'Astana', 'Astana Hub'),
  ('bb000000-0000-4000-8000-000000000006', 'Astana', 'AITU Media Lab'),
  ('bb000000-0000-4000-8000-000000000007', 'Almaty', 'Abay Opera House'),
  ('bb000000-0000-4000-8000-000000000008', 'Shymkent', 'Independence Square'),
  ('bb000000-0000-4000-8000-000000000009', 'Shymkent', 'Turkistan Palace'),
  ('bb000000-0000-4000-8000-000000000010', 'Karaganda', 'Creative Hub'),
  ('bb000000-0000-4000-8000-000000000011', 'Astana', 'Zhastar Theatre'),
  ('bb000000-0000-4000-8000-000000000012', 'Almaty', 'Halyk Arena')
ON CONFLICT DO NOTHING;
INSERT INTO events(id,venue_id,title,category,starts_at,price,capacity) VALUES
  ('5d105834-e00e-4872-ad38-fe598cd20f11', 'bb000000-0000-4000-8000-000000000001', 'Steppe Sound Festival', 'Music', (timezone('Asia/Almaty',now())::date + 2 + time '18:00') AT TIME ZONE 'Asia/Almaty', 18500, 6000),
  ('5f0eca2f-8256-408d-aae3-6670910c4604', 'bb000000-0000-4000-8000-000000000002', 'Indie Nights', 'Music', (timezone('Asia/Almaty',now())::date + 4 + time '20:00') AT TIME ZONE 'Asia/Almaty', 6500, 320),
  ('e08f4544-59e1-4cbd-91b1-7ce65486bda9', 'bb000000-0000-4000-8000-000000000003', 'Open Air Jazz', 'Music', (timezone('Asia/Almaty',now())::date + 6 + time '19:00') AT TIME ZONE 'Asia/Almaty', 9500, 600),
  ('5ea0cb4b-c5a9-4dbd-80ef-15fd1378dfc8', 'bb000000-0000-4000-8000-000000000004', 'Winter Strings', 'Music', (timezone('Asia/Almaty',now())::date + 8 + time '19:30') AT TIME ZONE 'Asia/Almaty', 8000, 1500),
  ('40cbedf2-c93a-43a3-8df7-461bf0a49c79', 'bb000000-0000-4000-8000-000000000005', 'Women in Tech Summit', 'Conference', (timezone('Asia/Almaty',now())::date + 10 + time '09:30') AT TIME ZONE 'Asia/Almaty', 15000, 230),
  ('2e88ddd4-0e9b-45bf-9064-2e8f43650682', 'bb000000-0000-4000-8000-000000000006', 'Build a Ticket App with Nurzhan Bakirov · 241276', 'Workshop', (timezone('Asia/Almaty',now())::date + 12 + time '13:00') AT TIME ZONE 'Asia/Almaty', 0, 28),
  ('58d5629a-417e-4efe-ab12-9a030d886f56', 'bb000000-0000-4000-8000-000000000007', 'Abai', 'Theatre', (timezone('Asia/Almaty',now())::date + 14 + time '18:30') AT TIME ZONE 'Asia/Almaty', 12500, 750),
  ('85b377fa-799b-48be-bff8-4770a8e57e27', 'bb000000-0000-4000-8000-000000000008', 'City Half Marathon', 'Sport', (timezone('Asia/Almaty',now())::date + 16 + time '07:00') AT TIME ZONE 'Asia/Almaty', 9000, 2500),
  ('94e62ae3-8ac5-4342-925d-0157afeb46e4', 'bb000000-0000-4000-8000-000000000009', 'Dombra After Dark', 'Music', (timezone('Asia/Almaty',now())::date + 18 + time '20:00') AT TIME ZONE 'Asia/Almaty', 5000, 550),
  ('2320680e-5489-4988-87dc-0921dd23d06b', 'bb000000-0000-4000-8000-000000000010', 'Design for Print', 'Workshop', (timezone('Asia/Almaty',now())::date + 20 + time '11:00') AT TIME ZONE 'Asia/Almaty', 4500, 22),
  ('75439fa0-4e08-4f25-b7bf-b5420cd41317', 'bb000000-0000-4000-8000-000000000011', 'The Cherry Orchard', 'Theatre', (timezone('Asia/Almaty',now())::date + 22 + time '19:00') AT TIME ZONE 'Asia/Almaty', 5500, 340),
  ('eee2879e-32b9-470a-9681-40a96122d8cb', 'bb000000-0000-4000-8000-000000000012', 'Spring Basketball Finals', 'Sport', (timezone('Asia/Almaty',now())::date + 24 + time '16:00') AT TIME ZONE 'Asia/Almaty', 3500, 3100)
ON CONFLICT DO NOTHING;
INSERT INTO buyers(email) VALUES
  ('aliya@example.org'),
  ('arman@example.org'),
  ('dana@example.org'),
  ('ilyas@example.org'),
  ('medina@example.org'),
  ('diyar@example.org')
ON CONFLICT DO NOTHING;
INSERT INTO tickets(event_id,buyer_email,seat,price_paid) VALUES
  ('5d105834-e00e-4872-ad38-fe598cd20f11', 'aliya@example.org', 'A1', 18500),
  ('5d105834-e00e-4872-ad38-fe598cd20f11', 'arman@example.org', 'A2', 18500),
  ('5d105834-e00e-4872-ad38-fe598cd20f11', 'dana@example.org', 'A3', 18500),
  ('5f0eca2f-8256-408d-aae3-6670910c4604', 'ilyas@example.org', 'A4', 6500),
  ('e08f4544-59e1-4cbd-91b1-7ce65486bda9', 'medina@example.org', 'A5', 9500),
  ('5ea0cb4b-c5a9-4dbd-80ef-15fd1378dfc8', 'diyar@example.org', 'A6', 8000),
  ('40cbedf2-c93a-43a3-8df7-461bf0a49c79', 'aliya@example.org', 'A7', 15000),
  ('58d5629a-417e-4efe-ab12-9a030d886f56', 'arman@example.org', 'A8', 12500),
  ('85b377fa-799b-48be-bff8-4770a8e57e27', 'dana@example.org', 'A9', 9000)
ON CONFLICT DO NOTHING;
UPDATE events e SET sold = (SELECT count(*) FROM tickets t WHERE t.event_id=e.id)
WHERE e.id IN (SELECT event_id FROM tickets);
COMMIT;
