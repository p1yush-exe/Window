import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import Razorpay from 'razorpay';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { productId, amount, currency } = body;

    if (!productId || !amount) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const razorpay = new Razorpay({
      key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '',
      key_secret: process.env.RAZORPAY_KEY_SECRET || '',
    });

    const options = {
      amount: amount, // amount in smallest currency unit
      currency: currency || 'INR',
      receipt: `receipt_${Date.now()}`,
    };

    const order = await razorpay.orders.create(options);

    const supabase = await createClient();
    
    // Create an order record in database
    const { data: dbOrder, error } = await supabase
      .from('orders')
      .insert({
        product_id: productId,
        amount: amount / 100,
        currency: currency || 'INR',
        razorpay_order_id: order.id,
        status: 'created'
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating db order:', error);
    }

    return NextResponse.json({
      orderId: order.id,
      dbOrderId: dbOrder?.id
    });
  } catch (error) {
    console.error('Error in create-order API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
