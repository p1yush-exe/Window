import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { buyer_id, product_id, direction } = body;

    const supabase = await createClient();
    
    // Log the swipe
    const { error: swipeError } = await supabase
      .from('swipes')
      .insert({ buyer_id, product_id, direction });

    if (swipeError) throw swipeError;

    // If interested, create conversation
    if (direction === 'right' || direction === 'super') {
      // First get the seller id from the product
      const { data: product } = await supabase
        .from('products')
        .select('seller_id')
        .eq('id', product_id)
        .single();

      if (product) {
        // Check if convo already exists
        const { data: existingConvo } = await supabase
          .from('conversations')
          .select('id')
          .eq('buyer_id', buyer_id)
          .eq('product_id', product_id)
          .single();
          
        if (!existingConvo) {
          await supabase
            .from('conversations')
            .insert({
              buyer_id,
              seller_id: product.seller_id,
              product_id
            });
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error logging swipe:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
