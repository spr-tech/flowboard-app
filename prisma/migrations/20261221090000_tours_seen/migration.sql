-- Guided tours (feature-onboarding-tour). Add-only: one column with a default.
-- Existing users start with an empty list, so they see each tour once too.
ALTER TABLE "User" ADD COLUMN "toursSeen" TEXT[] DEFAULT ARRAY[]::TEXT[];
