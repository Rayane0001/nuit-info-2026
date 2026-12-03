SELECT id, created_at
FROM journal
WHERE 1 = 1
  AND account_id = :account_id
ORDER BY created_at;
