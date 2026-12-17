-- Use only in a disposable review database.
BEGIN;
DO $check$
DECLARE
  a bigint;
  b bigint;
  u bigint;
  x bigint;
  y bigint;
BEGIN
  INSERT INTO organizations(name, slug) VALUES ('Alpha test','alpha-test') RETURNING id INTO a;
  INSERT INTO organizations(name, slug) VALUES ('Bravo test','bravo-test') RETURNING id INTO b;
  INSERT INTO users(name,email,password) VALUES ('Test','test@example.invalid','disabled') RETURNING id INTO u;
  INSERT INTO memberships(organization_id,user_id) VALUES(a,u) RETURNING id INTO x;
  INSERT INTO accounts(organization_id,name,kind,status,owner_id) VALUES(a,'Cedar','customer','active',x);
  BEGIN
    INSERT INTO accounts(organization_id,name,kind,status,owner_id) VALUES(b,'Invalid','customer','active',x);
    RAISE EXCEPTION 'Cross-organization owner accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO memberships(organization_id,user_id) VALUES(a,u);
    RAISE EXCEPTION 'Duplicate membership accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  INSERT INTO fiscal_periods(organization_id,starts,ends,status) VALUES(a,'2026-01-01','2026-12-31','open') RETURNING id INTO y;
  INSERT INTO journal_entries(organization_id,period_id,reference,transaction_date,description,currency,status)
    VALUES(a,y,'A1','2026-01-12','Example','XOF','draft') RETURNING id INTO x;
  INSERT INTO ledger_accounts(organization_id,code,name,category,normal_side,active)
    VALUES(a,'100','Cash','asset','debit',true) RETURNING id INTO y;
  BEGIN
    INSERT INTO journal_lines(organization_id,entry_id,ledger_account_id,debit,credit) VALUES(a,x,y,10,10);
    RAISE EXCEPTION 'Double-sided journal line accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  INSERT INTO media_libraries(organization_id,code,title,classification,owner_id)
    SELECT a,'studio','Studio','publishable',id FROM memberships WHERE organization_id=a RETURNING id INTO x;
  INSERT INTO media_folders(organization_id,library_id,name,position,inherit_access,created_by)
    SELECT a,x,'Photos',0,true,id FROM memberships WHERE organization_id=a RETURNING id INTO y;
  BEGIN
    INSERT INTO media_folders(organization_id,library_id,name,position,inherit_access,created_by)
      SELECT a,x,'PHOTOS',1,true,id FROM memberships WHERE organization_id=a;
    RAISE EXCEPTION 'Duplicate folder accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO media_grants(organization_id,library_id,action,effect,granted_by,starts_at)
      SELECT a,x,'publish','allow',id,now() FROM memberships WHERE organization_id=a;
    RAISE EXCEPTION 'Unassigned media grant accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO media_items(organization_id,library_id,folder_id,title,kind,owner_id,status,public_id)
      SELECT a,x,y,'Unscanned','photo',id,'ready',gen_random_uuid() FROM memberships WHERE organization_id=a;
    RAISE EXCEPTION 'Ready item without a version accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END;
$check$;
ROLLBACK;
