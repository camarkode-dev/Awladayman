export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createClient } from '@/lib/supabase/server';

function nameParts(user: any) {
  const fullName = user?.user_metadata?.full_name || user?.user_metadata?.name || '';
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  return {
    firstName: user?.user_metadata?.given_name || parts[0] || 'Owner',
    lastName: user?.user_metadata?.family_name || parts.slice(1).join(' ') || 'User',
  };
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user?.email) {
      return NextResponse.json({ success: false, error: 'يجب تسجيل الدخول عبر Google أولا' }, { status: 401 });
    }

    const tenantCount = await prisma.tenant.count();
    if (tenantCount > 0) {
      return NextResponse.json({ success: false, error: 'النظام مُعد مسبقا. تواصل مع المدير لإضافة حسابك وصلاحياتك.' }, { status: 403 });
    }

    const { storeName, phone } = await req.json();
    if (!storeName?.trim()) {
      return NextResponse.json({ success: false, error: 'اسم المتجر مطلوب' }, { status: 400 });
    }

    const { firstName, lastName } = nameParts(user);
    const slug = `${String(storeName)
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^\w-]/g, '')
      .substring(0, 40) || 'store'}-${Date.now()}`;

    const tenant = await prisma.tenant.create({
      data: {
        id: user.id,
        name: storeName,
        nameAr: storeName,
        slug,
        email: user.email,
        phone: phone || null,
        users: {
          create: {
            id: user.id,
            email: user.email,
            firstName,
            lastName,
            phone: phone || null,
            avatarUrl: user.user_metadata?.avatar_url || null,
            role: 'OWNER',
          },
        },
        branches: {
          create: { name: storeName, nameAr: storeName, isMain: true },
        },
        invoiceSettings: { create: {} },
      },
      include: { users: true, branches: true },
    });

    const [owner, branch] = [tenant.users[0], tenant.branches[0]];
    await prisma.user.update({ where: { id: owner.id }, data: { branchId: branch.id } });

    await prisma.license.create({
      data: {
        tenantId: tenant.id,
        key: `TRIAL-${Date.now().toString(16).toUpperCase()}`,
        type: 'BASIC',
        status: 'ACTIVE',
        maxDevices: 5,
        maxUsers: 10,
        maxBranches: 3,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    return NextResponse.json({ success: true, data: { message: 'تم إعداد النظام عبر Google بنجاح' } });
  } catch {
    return NextResponse.json({ success: false, error: 'تعذر إتمام التسجيل عبر Google' }, { status: 500 });
  }
}
