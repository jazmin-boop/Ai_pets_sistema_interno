import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://tklidfhmhdhntsfvhdie.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_RXeFAzON99bMM7DwOfU8Ug_5NKLh7Ch';

const noOpAuthLock = async <R>(_name: string, _acquireTimeout: number, fn: () => Promise<R>): Promise<R> => {
  return await fn();
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    lock: noOpAuthLock
  }
});

