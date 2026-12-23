ALTER TABLE users ADD COLUMN active_assignment_id UUID;

CREATE TABLE teaching_assignments (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_type VARCHAR(24) NOT NULL CHECK (role_type IN ('instituteur', 'professeur')),
    cycle VARCHAR(32) NOT NULL,
    grade VARCHAR(64) NOT NULL,
    track VARCHAR(80) NOT NULL DEFAULT 'general',
    subject VARCHAR(120) NOT NULL,
    preferred_language VARCHAR(2) NOT NULL DEFAULT 'ar' CHECK (preferred_language IN ('ar', 'fr', 'en')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_assignment_user_context UNIQUE (user_id, role_type, cycle, grade, track, subject)
);
CREATE INDEX ix_assignments_user ON teaching_assignments(user_id, created_at);
ALTER TABLE users ADD CONSTRAINT fk_user_active_assignment
    FOREIGN KEY (active_assignment_id) REFERENCES teaching_assignments(id);

INSERT INTO teaching_assignments (
    id, user_id, role_type, cycle, grade, track, subject, preferred_language, created_at, updated_at
)
SELECT gen_random_uuid(), id, role_type, cycle, grade, 'general', subject, preferred_language, now(), now()
FROM users;
UPDATE users AS account
SET active_assignment_id = (
    SELECT assignment.id FROM teaching_assignments AS assignment
    WHERE assignment.user_id = account.id
    ORDER BY assignment.created_at ASC LIMIT 1
);

CREATE TABLE curriculum_tracks (
    id UUID PRIMARY KEY,
    role_type VARCHAR(24) NOT NULL,
    grade VARCHAR(64) NOT NULL,
    track VARCHAR(80) NOT NULL DEFAULT 'general',
    subject VARCHAR(120) NOT NULL,
    exam_track VARCHAR(32) NOT NULL DEFAULT 'none'
        CHECK (exam_track IN ('none', 'sixieme_concours', 'neuvieme_base', 'bac')),
    UNIQUE (role_type, grade, track, subject, exam_track)
);

CREATE TABLE curriculum_units (
    id UUID PRIMARY KEY,
    track_id UUID NOT NULL REFERENCES curriculum_tracks(id) ON DELETE CASCADE,
    trimester VARCHAR(2) NOT NULL CHECK (trimester IN ('T1', 'T2', 'T3')),
    order_index INTEGER NOT NULL,
    title VARCHAR(240) NOT NULL,
    UNIQUE (track_id, trimester, order_index)
);

CREATE TABLE curriculum_lessons (
    id UUID PRIMARY KEY,
    unit_id UUID NOT NULL REFERENCES curriculum_units(id) ON DELETE CASCADE,
    trimester VARCHAR(2) NOT NULL CHECK (trimester IN ('T1', 'T2', 'T3')),
    order_index INTEGER NOT NULL,
    title VARCHAR(240) NOT NULL,
    UNIQUE (unit_id, order_index)
);
CREATE INDEX ix_curriculum_lessons_unit ON curriculum_lessons(unit_id, order_index);

CREATE TABLE custom_units (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assignment_id UUID NOT NULL REFERENCES teaching_assignments(id) ON DELETE CASCADE,
    trimester VARCHAR(2) NOT NULL CHECK (trimester IN ('T1', 'T2', 'T3')),
    order_index INTEGER NOT NULL DEFAULT 0,
    title VARCHAR(240) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_custom_units_assignment ON custom_units(assignment_id, trimester, order_index);

CREATE TABLE ai_response_cache (
    cache_key VARCHAR(64) PRIMARY KEY,
    response_content TEXT NOT NULL,
    tokens_in INTEGER NOT NULL DEFAULT 0,
    tokens_out INTEGER NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_ai_response_cache_expires ON ai_response_cache(expires_at);

ALTER TABLE usage_ledger ADD COLUMN tokens_in INTEGER NOT NULL DEFAULT 0;
ALTER TABLE usage_ledger ADD COLUMN tokens_out INTEGER NOT NULL DEFAULT 0;
ALTER TABLE usage_ledger ADD COLUMN cached_hit BOOLEAN NOT NULL DEFAULT FALSE;

INSERT INTO curriculum_tracks (id, role_type, grade, track, subject, exam_track) VALUES
('30000000-0000-4000-8000-000000000001', 'instituteur', '3', 'general', 'العربية', 'none'),
('30000000-0000-4000-8000-000000000002', 'instituteur', '3', 'general', 'الرياضيات', 'none'),
('30000000-0000-4000-8000-000000000003', 'professeur', '3', 'علوم الحياة والأرض', 'علوم الحياة والأرض', 'bac');

INSERT INTO curriculum_units (id, track_id, trimester, order_index, title) VALUES
('31000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'T1', 1, 'القراءة والفهم: نصوص سردية ووصفية'),
('31000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'T1', 2, 'التراكيب: الجملة الاسمية والفعلية'),
('31000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', 'T2', 1, 'الإنتاج الكتابي: وصف حدث وشخصية'),
('31000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000002', 'T1', 1, 'الأعداد إلى حدود 9999 والعمليات'),
('31000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000002', 'T2', 1, 'القياس: الأطوال والكتل والسعات'),
('31000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000003', 'T1', 1, 'الخلية والتنظيم الخلوي'),
('31000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000003', 'T2', 1, 'المناعة والدفاع عن الذات'),
('31000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000003', 'T3', 1, 'التكاثر والوراثة');

INSERT INTO curriculum_lessons (id, unit_id, trimester, order_index, title) VALUES
('32000000-0000-4000-8000-000000000001', '31000000-0000-4000-8000-000000000001', 'T1', 1, 'قراءة نص وفهم معانيه'),
('32000000-0000-4000-8000-000000000002', '31000000-0000-4000-8000-000000000001', 'T1', 2, 'ترتيب الأحداث واستخراج الفكرة الرئيسية'),
('32000000-0000-4000-8000-000000000003', '31000000-0000-4000-8000-000000000002', 'T1', 1, 'تمييز مكونات الجملة'),
('32000000-0000-4000-8000-000000000004', '31000000-0000-4000-8000-000000000004', 'T1', 1, 'تفكيك الأعداد ومقارنتها'),
('32000000-0000-4000-8000-000000000005', '31000000-0000-4000-8000-000000000004', 'T1', 2, 'الجمع والطرح في وضعيات'),
('32000000-0000-4000-8000-000000000006', '31000000-0000-4000-8000-000000000006', 'T1', 1, 'مكونات الخلية ووظائفها'),
('32000000-0000-4000-8000-000000000007', '31000000-0000-4000-8000-000000000007', 'T2', 1, 'خطوط الدفاع المناعي');

INSERT INTO curriculum_sources (
    id, country, cycle, grade, subject, language, source_trust, access_scope, exam_track, title, body
) VALUES
('33000000-0000-4000-8000-000000000001', 'TN', 'primary', '6', 'الرياضيات', 'ar',
 'reference', 'public', 'sixieme_concours', 'تدريب استئناسي — مناظرة السادسة',
 'نموذج تدريبي غير رسمي: تمارين في الحساب وحل المسائل والهندسة، مع التدرج في الصعوبة. ليس وثيقة صادرة عن وزارة التربية.'),
('33000000-0000-4000-8000-000000000002', 'TN', 'middle', '9', 'الرياضيات', 'ar',
 'reference', 'public', 'neuvieme_base', 'تدريب استئناسي — امتحان التاسعة أساسي',
 'نموذج تدريبي غير رسمي: وضعيات في الحساب والجبر والهندسة مع تخصيص وقت للمراجعة. ليس وثيقة صادرة عن وزارة التربية.'),
('33000000-0000-4000-8000-000000000003', 'TN', 'secondary', '4', 'علوم الحياة والأرض', 'ar',
 'reference', 'public', 'bac', 'تدريب استئناسي — بكالوريا علوم الحياة والأرض',
 'نموذج تدريبي غير رسمي: أسئلة تحليل وثائق وتفسير نتائج وتمارين تركيبية في علوم الحياة والأرض. ليس وثيقة صادرة عن وزارة التربية.');

-- These seed entries are starter examples, not ministry-published or verified curriculum documents.
