export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, ok, unauthorized, forbidden, err, handleError } from '@/lib/api-utils';

async function requireAdmin() {
  const { dbUser } = await getAuthUser('ADMIN');
  return dbUser;
}

export async function GET() {
  try {
    const user = await requireAdmin();
    if (!user) return unauthorized();
    if (user.role !== 'OWNER' && user.role !== 'ADMIN') return forbidden();
    const [settings, faqs, conversations] = await Promise.all([
      prisma.shoppingAssistantSettings.findUnique({ where: { id: 'default' } }),
      prisma.shoppingAssistantFaq.findMany({ orderBy: { updatedAt: 'desc' } }),
      prisma.shoppingAssistantConversation.findMany({ orderBy: { updatedAt: 'desc' }, take: 150 }),
    ]);
    const unanswered = new Map<string, number>();
    const popular = new Map<string, number>();
    for (const conversation of conversations) {
      for (const question of conversation.unansweredQuestions) unanswered.set(question, (unanswered.get(question) || 0) + 1);
      for (const id of conversation.recommendedProductIds) popular.set(id, (popular.get(id) || 0) + 1);
    }
    const popularIds = Array.from(popular.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const productRows = popularIds.length ? await prisma.product.findMany({ where: { id: { in: popularIds.map(([id]) => id) } }, select: { id: true, name: true, nameAr: true } }) : [];
    const productNames = new Map(productRows.map((product) => [product.id, product]));
    return ok({
      settings: settings || { id: 'default', enabled: true, externalAiEnabled: false, welcomeMessage: '', welcomeMessageAr: '' }, faqs,
      conversations: conversations.slice(0, 40),
      unanswered: Array.from(unanswered.entries()).sort((a, b) => b[1] - a[1]).slice(0, 50).map(([question, count]) => ({ question, count })),
      popularProducts: popularIds.map(([id, count]) => ({ ...productNames.get(id), id, count })),
    });
  } catch (error) { return handleError(error, 'GET dashboard shopping assistant'); }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAdmin();
    if (!user) return unauthorized();
    if (user.role !== 'OWNER' && user.role !== 'ADMIN') return forbidden();
    const body = await req.json();
    if (body.action === 'settings') {
      if (typeof body.enabled !== 'boolean') return err('Invalid enabled value.', 400);
      if (typeof body.externalAiEnabled !== 'boolean') return err('Invalid external AI setting.', 400);
      const settings = await prisma.shoppingAssistantSettings.upsert({
        where: { id: 'default' }, create: { id: 'default', enabled: body.enabled, externalAiEnabled: body.externalAiEnabled, welcomeMessage: String(body.welcomeMessage || '').slice(0, 500), welcomeMessageAr: String(body.welcomeMessageAr || '').slice(0, 500) },
        update: { enabled: body.enabled, externalAiEnabled: body.externalAiEnabled, welcomeMessage: String(body.welcomeMessage || '').slice(0, 500), welcomeMessageAr: String(body.welcomeMessageAr || '').slice(0, 500) },
      });
      return ok({ settings });
    }
    if (body.action === 'saveFaq') {
      const questionEnglish = typeof body.question === 'string' ? body.question.trim().slice(0, 300) : '';
      const questionArabic = typeof body.questionAr === 'string' ? body.questionAr.trim().slice(0, 300) : '';
      const answerEnglish = typeof body.answer === 'string' ? body.answer.trim().slice(0, 3000) : '';
      const answerArabic = typeof body.answerAr === 'string' ? body.answerAr.trim().slice(0, 3000) : '';
      const question = questionEnglish || questionArabic;
      const answer = answerEnglish || answerArabic;
      if (!question || !answer) return err('Question and answer are required.', 400);
      const faqData = { question, answer, questionAr: questionArabic || null, answerAr: answerArabic || null, category: String(body.category || 'general').slice(0, 80), keywords: Array.isArray(body.keywords) ? body.keywords.filter((item: unknown) => typeof item === 'string').slice(0, 20).map((item: string) => item.slice(0, 50)) : [], isActive: body.isActive !== false };
      const faq = body.id ? await prisma.shoppingAssistantFaq.update({ where: { id: String(body.id) }, data: faqData }) : await prisma.shoppingAssistantFaq.create({ data: faqData });
      return ok({ faq });
    }
    if (body.action === 'deleteFaq' && typeof body.id === 'string') {
      await prisma.shoppingAssistantFaq.delete({ where: { id: body.id } });
      return ok({ deleted: true });
    }
    if (body.action === 'reviewQuestion' && typeof body.question === 'string') {
      const question = body.question.slice(0, 800);
      const rows = await prisma.shoppingAssistantConversation.findMany({ where: { unansweredQuestions: { has: question } }, select: { id: true, unansweredQuestions: true } });
      for (const row of rows) await prisma.shoppingAssistantConversation.update({ where: { id: row.id }, data: { unansweredQuestions: row.unansweredQuestions.filter((item) => item !== question) } });
      return ok({ reviewed: true });
    }
    return err('Unknown assistant action.', 400);
  } catch (error) { return handleError(error, 'PATCH dashboard shopping assistant'); }
}
