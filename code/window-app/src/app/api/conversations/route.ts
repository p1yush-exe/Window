import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const buyerId = searchParams.get('buyer_id');
  const sellerId = searchParams.get('seller_id');

  const supabase = await createClient();
  
  try {
    let query = supabase
      .from('conversations')
      .select('*, product:products(*), seller:users!seller_id(*), buyer:users!buyer_id(*)');
      
    if (buyerId) {
      query = query.eq('buyer_id', buyerId);
    } else if (sellerId) {
      query = query.eq('seller_id', sellerId);
    }

    const { data, error } = await query;

    if (error) throw error;
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching conversations:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
