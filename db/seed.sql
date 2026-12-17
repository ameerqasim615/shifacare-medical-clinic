-- ShifaCare Clinic seed — ALL data is fictional demo data. No real patient records.
-- Demo admin:   admin@shifacare.demo   / Admin@123
-- Demo patient: patient@shifacare.demo / Patient@123
DELETE FROM activity_log; DELETE FROM contact_inquiries; DELETE FROM appointments;
DELETE FROM doctor_availability; DELETE FROM doctors; DELETE FROM departments; DELETE FROM users;

INSERT INTO users (id,name,email,password_hash,role,phone,gender,date_of_birth,blood_group,address) VALUES
(1,'Clinic Admin','admin@shifacare.demo','pbkdf2$100000$fGFMtUnE7EqlQWlgH/7lAg==$nIVi4HI6eSc4K9F/YNqT+qECF8L4QFCJZ4G62NaMGWI=','admin','0300-1112233','female','1988-04-12','O+','ShifaCare Clinic, Lahore'),
(2,'Ayesha Khan (Demo Patient)','patient@shifacare.demo','pbkdf2$100000$G1UXbBD+8cITecTDVoPLJw==$rEaDPblNXysal4XrQpWhtkrgq0LotR1UcK0KwU4C7Pc=','patient','0321-5550102','female','1996-08-21','B+','Demo Street, Lahore'),
(3,'Bilal Ahmed (Demo)','bilal.demo@shifacare.demo','pbkdf2$100000$G1UXbBD+8cITecTDVoPLJw==$rEaDPblNXysal4XrQpWhtkrgq0LotR1UcK0KwU4C7Pc=','patient','0333-5550103','male','1991-02-03','A+','Demo Town, Lahore'),
(4,'Fatima Noor (Demo)','fatima.demo@shifacare.demo','pbkdf2$100000$G1UXbBD+8cITecTDVoPLJw==$rEaDPblNXysal4XrQpWhtkrgq0LotR1UcK0KwU4C7Pc=','patient','0345-5550104','female','2001-11-30','AB+','Demo Colony, Lahore'),
(5,'Usman Tariq (Demo)','usman.demo@shifacare.demo','pbkdf2$100000$G1UXbBD+8cITecTDVoPLJw==$rEaDPblNXysal4XrQpWhtkrgq0LotR1UcK0KwU4C7Pc=','patient','0301-5550105','male','1985-06-17','O-','Demo Avenue, Lahore');

INSERT INTO departments (id,name,slug,description,icon,floor) VALUES
(1,'General Medicine','general-medicine','Everyday illness, fever, infections, check-ups and long-term condition care for the whole family.','Stethoscope','Ground Floor'),
(2,'Cardiology','cardiology','Heart health screening, ECG review, blood-pressure and cholesterol management.','HeartPulse','First Floor'),
(3,'Pediatrics','pediatrics','Gentle child healthcare, vaccinations guidance and growth monitoring.','Baby','Ground Floor'),
(4,'Dermatology','dermatology','Skin, hair and nail care — acne, eczema, allergies and cosmetic guidance.','Sparkles','First Floor'),
(5,'Orthopedics','orthopedics','Bone, joint and muscle care — back pain, sports injuries and arthritis.','Bone','Second Floor'),
(6,'Dentistry','dentistry','Dental check-ups, cleaning, fillings and pain relief in a calm setting.','Smile','Second Floor');

INSERT INTO doctors (id,department_id,name,slug,specialization,qualification,experience_years,fee,bio,room,photo_url,rating) VALUES
(1,1,'Dr. Sarah Mahmood','dr-sarah-mahmood','General Physician','MBBS, FCPS (Family Medicine)',12,2000,'Dr. Sarah focuses on preventive care and clear explanations, helping patients understand their treatment plan step by step.','Room G-01','https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=800&q=80',4.9),
(2,1,'Dr. Ahmed Raza','dr-ahmed-raza','Internal Medicine Specialist','MBBS, MD (Internal Medicine)',15,2500,'Dr. Ahmed manages diabetes, thyroid and blood-pressure care with structured follow-up plans.','Room G-02','https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=800&q=80',4.8),
(3,2,'Dr. Hassan Iqbal','dr-hassan-iqbal','Consultant Cardiologist','MBBS, FCPS (Cardiology)',18,4000,'Dr. Hassan specialises in preventive cardiology, chest-pain evaluation and heart-failure follow-up.','Room 1-04','https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=800&q=80',4.9),
(4,3,'Dr. Maryam Siddiqui','dr-maryam-siddiqui','Pediatrician','MBBS, DCH, FCPS (Pediatrics)',10,2200,'Dr. Maryam is known for a warm, patient approach with children and practical guidance for parents.','Room G-05','https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=800&q=80',5.0),
(5,4,'Dr. Zainab Ali','dr-zainab-ali','Dermatologist','MBBS, FCPS (Dermatology)',9,3000,'Dr. Zainab treats acne, eczema and pigmentation with evidence-based, skin-friendly routines.','Room 1-07','https://images.unsplash.com/photo-1651008376811-b90baee60c1f?auto=format&fit=crop&w=800&q=80',4.8),
(6,5,'Dr. Omar Farooq','dr-omar-farooq','Orthopedic Surgeon','MBBS, MS (Orthopedics)',14,3500,'Dr. Omar helps patients recover from joint pain and sports injuries, surgery only when truly needed.','Room 2-02','https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&w=800&q=80',4.7),
(7,6,'Dr. Hira Shah','dr-hira-shah','Dental Surgeon','BDS, MDS (Operative Dentistry)',8,1800,'Dr. Hira provides pain-free dentistry, from routine cleaning to restorative fillings.','Room 2-06','https://images.unsplash.com/photo-1582750433449-648ed127bb54?auto=format&fit=crop&w=800&q=80',4.9),
(8,2,'Dr. Imran Sheikh','dr-imran-sheikh','Cardiologist','MBBS, MRCP, FCPS (Cardiology)',16,3800,'Dr. Imran focuses on hypertension, lipid management and post-procedure cardiac rehabilitation.','Room 1-05','https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=800&q=80',4.8);

-- day_of_week: 0=Sun 1=Mon 2=Tue 3=Wed 4=Thu 5=Fri 6=Sat ; 30-minute slots
INSERT INTO doctor_availability (doctor_id,day_of_week,start_time,end_time,slot_minutes) VALUES
(1,1,'09:00','13:00',30),(1,2,'09:00','13:00',30),(1,3,'09:00','13:00',30),(1,4,'09:00','13:00',30),(1,5,'09:00','12:00',30),(1,6,'10:00','13:00',30),
(2,1,'16:00','20:00',30),(2,3,'16:00','20:00',30),(2,5,'16:00','20:00',30),
(3,1,'10:00','14:00',30),(3,2,'10:00','14:00',30),(3,4,'10:00','14:00',30),(3,6,'10:00','13:00',30),
(4,1,'09:00','13:00',30),(4,2,'09:00','13:00',30),(4,3,'09:00','13:00',30),(4,4,'09:00','13:00',30),(4,5,'09:00','12:00',30),
(5,2,'15:00','19:00',30),(5,4,'15:00','19:00',30),(5,6,'11:00','15:00',30),
(6,1,'14:00','18:00',30),(6,3,'14:00','18:00',30),(6,5,'14:00','18:00',30),
(7,1,'10:00','16:00',30),(7,2,'10:00','16:00',30),(7,3,'10:00','16:00',30),(7,4,'10:00','16:00',30),(7,6,'10:00','14:00',30),
(8,2,'16:00','20:00',30),(8,4,'16:00','20:00',30),(8,5,'16:00','19:00',30);

-- Sample appointments (fictional). 2026-12-21 is Monday, 2026-12-22 Tuesday.
INSERT INTO appointments (patient_id,doctor_id,department_id,appointment_date,time_slot,reason,status) VALUES
(2,1,1,'2026-12-21','09:00','Seasonal flu follow-up and general check-up','confirmed'),
(2,4,3,'2026-12-10','09:30','Child vaccination guidance visit (demo)','completed'),
(2,5,4,'2026-12-22','15:00','Acne treatment review','pending'),
(3,3,2,'2026-12-21','10:00','Blood pressure and ECG review','confirmed'),
(4,7,6,'2026-12-21','10:30','Dental cleaning and check-up','pending'),
(5,6,5,'2026-12-08','14:00','Knee pain assessment','completed'),
(3,2,1,'2026-12-21','16:00','Diabetes follow-up','pending'),
(4,1,1,'2026-12-19','10:00','Fever consultation (cancelled by patient)','cancelled');

INSERT INTO contact_inquiries (name,email,phone,subject,message,status) VALUES
('Demo Visitor','visitor@demo.example','0300-5550199','Appointment help','Assalamualaikum, do you offer Saturday appointments for cardiology? (demo message)','new'),
('Demo Visitor Two','visitor2@demo.example',NULL,'Clinic timings','What are the clinic opening hours on Friday? (demo message)','contacted');

INSERT INTO activity_log (user_id,action,entity,entity_id) VALUES (1,'seed','system',NULL);
