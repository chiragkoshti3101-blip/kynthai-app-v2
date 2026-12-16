-- H3: family-link consent. New family_members rows default to 'pending'
-- instead of 'accepted', so a linked real account grants no access until
-- it accepts the invite. Application code sets 'accepted' explicitly only
-- for unlinked owner-managed profiles and on invite acceptance.
--
-- Existing rows are NOT rewritten here: rows created by the old direct-add
-- path may link accounts that never consented. Audit them first (see PR
-- description for the query) and flip non-consented links to 'pending'
-- with inviteEmail set, or unlink them, as a reviewed data change.
ALTER TABLE "family_members" ALTER COLUMN "inviteStatus" SET DEFAULT 'pending';
