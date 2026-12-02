'use client';

import React, { useState } from 'react';
import { ArrowLeft, ShieldCheck, CheckCircle2, Loader2, Apple, CreditCard, Wallet } from 'lucide-react';
import { Product } from '@/types';
import PayButton from './PayButton';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  selectedProductId: string | null;
  buyerEmail: string;
  buyerName: string;
}

export default function PaymentModal({
  isOpen,
  onClose,
  products,
  selectedProductId,
  buyerEmail,
  buyerName
}: PaymentModalProps) {
  const [step, setStep] = useState<'details' | 'loading' | 'success'>('details');
  const [method, setMethod] = useState<'apple' | 'card' | 'wallet'>('card');
  const [receiptData, setReceiptData] = useState<any>(null);

  if (!isOpen) return null;

  const product = products.find(p => p.id === selectedProductId) || products[0];
  if (!product) return null;

  const handleSuccess = (data: any) => {
    setReceiptData(data);
    setStep('success');
  };

  if (step === 'success') {
    return (
      <div className="fixed inset-0 bg-[#0c0c12] text-zinc-100 flex flex-col font-jakarta z-50">
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mb-6">
            <CheckCircle2 className="w-10 h-10 text-emerald-500" />
          </div>
          <h2 className="text-2xl font-bold mb-2">Payment Successful!</h2>
          <p className="text-zinc-400 mb-8">Your order has been placed and secured by Window Escrow.</p>
          
          <div className="w-full max-w-sm bg-zinc-900/50 rounded-2xl p-6 mb-8 text-left border border-zinc-800">
            <div className="flex justify-between mb-3 text-sm">
              <span className="text-zinc-500">Order ID</span>
              <span className="font-mono text-zinc-300">{receiptData?.orderId || 'ORD-948271'}</span>
            </div>
            <div className="flex justify-between mb-3 text-sm">
              <span className="text-zinc-500">Item</span>
              <span className="text-zinc-300 font-medium truncate ml-4">{product.title}</span>
            </div>
            <div className="flex justify-between pt-3 border-t border-zinc-800 font-bold">
              <span>Total Paid</span>
              <span className="text-emerald-400">${product.price.toFixed(2)}</span>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="w-full max-w-sm bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-4 rounded-2xl transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-[#0c0c12] text-zinc-100 flex flex-col font-jakarta z-50 overflow-y-auto">
      <div className="sticky top-0 bg-[#0c0c12] z-10 flex items-center p-4 border-b border-zinc-800">
        <button onClick={onClose} className="p-2 -ml-2 rounded-full hover:bg-zinc-800 text-zinc-300">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-xl font-bold ml-2">Window In-App Pay</h1>
      </div>

      <div className="p-4 flex-1">
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 flex items-start mb-6">
          <ShieldCheck className="w-6 h-6 text-emerald-500 mr-3 shrink-0" />
          <div>
            <h3 className="font-semibold text-emerald-400 text-sm">Escrow Protection Active</h3>
            <p className="text-xs text-zinc-400 mt-1">Funds are held securely and only released to the vendor when you confirm delivery.</p>
          </div>
        </div>

        <h2 className="text-lg font-bold mb-4">Order Summary</h2>
        <div className="bg-zinc-900 rounded-2xl p-5 mb-6 border border-zinc-800">
          <div className="flex items-center mb-4">
            <div className="w-16 h-16 rounded-xl bg-zinc-800 overflow-hidden mr-4">
              {product.images?.[0] && (
                <img src={product.images[0]} alt={product.title} className="w-full h-full object-cover" />
              )}
            </div>
            <div>
              <h3 className="font-semibold">{product.title}</h3>
              <p className="text-zinc-400 text-sm">{product.category}</p>
            </div>
          </div>
          
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-zinc-400">Vendor Price</span>
              <span>${product.price.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Escrow Fee</span>
              <span className="text-emerald-400 font-medium">$0.00</span>
            </div>
            <div className="flex justify-between pt-3 border-t border-zinc-800 font-bold text-lg">
              <span>Total</span>
              <span>${product.price.toFixed(2)}</span>
            </div>
          </div>
        </div>

        <h2 className="text-lg font-bold mb-4">Payment Method</h2>
        <div className="space-y-3 mb-8">
          <label className={`flex items-center p-4 rounded-xl border cursor-pointer transition-colors ${method === 'apple' ? 'border-emerald-500 bg-emerald-500/5' : 'border-zinc-800 bg-zinc-900'}`}>
            <input type="radio" name="payment_method" checked={method === 'apple'} onChange={() => setMethod('apple')} className="hidden" />
            <Apple className="w-6 h-6 mr-3 text-zinc-100" />
            <span className="flex-1 font-medium">Apple Pay</span>
            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${method === 'apple' ? 'border-emerald-500' : 'border-zinc-600'}`}>
              {method === 'apple' && <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full" />}
            </div>
          </label>
          
          <label className={`flex items-center p-4 rounded-xl border cursor-pointer transition-colors ${method === 'card' ? 'border-emerald-500 bg-emerald-500/5' : 'border-zinc-800 bg-zinc-900'}`}>
            <input type="radio" name="payment_method" checked={method === 'card'} onChange={() => setMethod('card')} className="hidden" />
            <CreditCard className="w-6 h-6 mr-3 text-zinc-100" />
            <span className="flex-1 font-medium">Credit Card •••• 4242</span>
            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${method === 'card' ? 'border-emerald-500' : 'border-zinc-600'}`}>
              {method === 'card' && <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full" />}
            </div>
          </label>

          <label className={`flex items-center p-4 rounded-xl border cursor-pointer transition-colors ${method === 'wallet' ? 'border-emerald-500 bg-emerald-500/5' : 'border-zinc-800 bg-zinc-900'}`}>
            <input type="radio" name="payment_method" checked={method === 'wallet'} onChange={() => setMethod('wallet')} className="hidden" />
            <Wallet className="w-6 h-6 mr-3 text-zinc-100" />
            <span className="flex-1 font-medium">Window Wallet <span className="text-zinc-500 font-normal">($250.00)</span></span>
            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${method === 'wallet' ? 'border-emerald-500' : 'border-zinc-600'}`}>
              {method === 'wallet' && <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full" />}
            </div>
          </label>
        </div>

        <div className="bg-zinc-900/50 rounded-xl p-4 mb-8">
          <p className="text-xs text-zinc-500">Account: <span className="text-zinc-300 font-medium">{buyerEmail}</span></p>
        </div>
      </div>

      <div className="p-4 bg-[#0c0c12] border-t border-zinc-800 sticky bottom-0">
        <PayButton 
          product={product} 
          buyerEmail={buyerEmail}
          buyerName={buyerName}
          onSuccess={handleSuccess} 
        />
      </div>
    </div>
  );
}
