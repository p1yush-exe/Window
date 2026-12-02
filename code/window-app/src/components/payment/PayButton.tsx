'use client';

import React, { useState } from 'react';
import { Lock, Loader2 } from 'lucide-react';
import { Product } from '@/types';

// Add razorpay to window
declare global {
  interface Window {
    Razorpay: any;
  }
}

interface PayButtonProps {
  product: Product;
  buyerEmail: string;
  buyerName: string;
  onSuccess: (paymentData: any) => void;
}

export default function PayButton({ product, buyerEmail, buyerName, onSuccess }: PayButtonProps) {
  const [loading, setLoading] = useState(false);

  const handlePayment = async () => {
    if (!window.Razorpay) {
      alert('Payment system is not loaded yet. Please try again.');
      return;
    }

    setLoading(true);
    try {
      const orderRes = await fetch('/api/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          amount: product.price * 100, // Amount in paise
          currency: 'INR'
        })
      });
      
      const orderData = await orderRes.json();
      if (!orderRes.ok) throw new Error(orderData.error);

      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID, // Enter the Key ID generated from the Dashboard
        amount: product.price * 100, 
        currency: 'INR',
        name: 'Window App',
        description: `Purchase of ${product.title}`,
        order_id: orderData.orderId,
        handler: async function (response: any) {
          try {
            const verifyRes = await fetch('/api/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                productId: product.id
              })
            });
            const verifyData = await verifyRes.json();
            if (verifyRes.ok) {
              onSuccess(verifyData);
            } else {
              alert('Payment verification failed');
            }
          } catch (err) {
            console.error(err);
            alert('Error verifying payment');
          }
        },
        prefill: {
          name: buyerName,
          email: buyerEmail,
        },
        theme: {
          color: '#10b981' // emerald-500
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (response: any) {
        alert(response.error.description);
      });
      rzp.open();
    } catch (error) {
      console.error(error);
      alert('Error initiating payment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handlePayment}
      disabled={loading}
      className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3.5 px-6 rounded-2xl flex items-center justify-center transition-all disabled:opacity-70"
    >
      {loading ? (
        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
      ) : (
        <Lock className="w-5 h-5 mr-2" />
      )}
      Pay ${product.price}
    </button>
  );
}
