import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://pcaypigyqhgzjxogzcfj.supabase.co';

const supabaseKey = sb_publishable_8ekhIHWCTOLLmHbBXG80bw_zC6dTF7n

export const supabase = createClient(supabaseUrl, supabaseKey);
