import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get('category');
  const buyerId = searchParams.get('buyer_id');

  const supabase = await createClient();
  
  try {
    let query = supabase.from('products').select('*');
    
    if (category) {
      query = query.eq('category', category);
    }

    const { data: products, error } = await query;

    if (error) throw error;

    let filteredProducts = products;

    if (buyerId && products.length > 0) {
      // Fetch user's swiped product IDs to exclude them
      const { data: swipes } = await supabase
        .from('swipes')
        .select('product_id')
        .eq('buyer_id', buyerId);
        
      const swipedIds = new Set(swipes?.map(s => s.product_id) || []);
      filteredProducts = products.filter(p => !swipedIds.has(p.id));
    }

    return NextResponse.json(filteredProducts);
  } catch (error) {
    console.error('Error fetching products:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('products')
      .insert(body)
      .select()
      .single();

    if (error) throw error;
    
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error creating product:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
