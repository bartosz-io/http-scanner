ALTER TABLE reports ADD COLUMN hostname TEXT;
ALTER TABLE reports ADD COLUMN project_key TEXT;
ALTER TABLE reports ADD COLUMN scoring_version TEXT;
CREATE INDEX idx_reports_project_host ON reports(project_key, hostname, url, created_at DESC, hash DESC);
CREATE INDEX idx_reports_history ON reports(url, created_at DESC, hash DESC);
CREATE INDEX idx_reports_missing_groups ON reports(hash) WHERE project_key IS NULL OR hostname IS NULL;
