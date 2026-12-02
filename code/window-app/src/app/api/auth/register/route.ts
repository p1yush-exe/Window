import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { UserRole } from '@/types';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);

    if (!body) {
      return NextResponse.json(
        { error: 'Invalid request body' },
        { status: 400 }
      );
    }

    const { firebase_uid, email, display_name, role } = body;

    if (!firebase_uid || !email) {
      return NextResponse.json(
        { error: 'Missing required fields: firebase_uid and email are required' },
        { status: 400 }
      );
    }

    const userRole: UserRole = role === 'seller' ? 'seller' : 'buyer';

    const supabase = createServerClient();

    const { data: user, error } = await supabase
      .from('users')
      .upsert(
        {
          firebase_uid,
          email,
          display_name: display_name || null,
          role: userRole,
        },
        { onConflict: 'firebase_uid' }
      )
      .select()
      .single();

    if (error) {
      console.error('Failed to create user in Supabase:', error);
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        user,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('Registration API error:', err);
    return NextResponse.json(
      { error: err?.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
