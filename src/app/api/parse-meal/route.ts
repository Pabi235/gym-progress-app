import { NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { createClient } from '@/lib/supabase/server';
import { MEAL_TYPES, type MealType } from '@/lib/types';

interface ParsedMacros {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  fiber_g: number;
}

export async function POST(request: Request) {
  try {
    // 1. Verify Google SSO user session first so random internet bots cannot use your API key
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.includes('YOUR_GEMINI_API_KEY')) {
      return NextResponse.json(
        {
          error:
            'GEMINI_API_KEY is not configured yet. Add your Gemini API key in .env.local (or Vercel Environment Variables), or use Manual Entry.',
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const description =
      typeof body.description === 'string' ? body.description.trim() : '';
    const meal_type: MealType = MEAL_TYPES.includes(body.meal_type)
      ? body.meal_type
      : 'Lunch';
    const logged_date =
      typeof body.logged_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.logged_date)
        ? body.logged_date
        : new Date().toISOString().slice(0, 10);

    if (!description) {
      return NextResponse.json(
        { error: 'Meal description is required' },
        { status: 400 }
      );
    }

    // 2. Call Gemini 2.5 Flash with strict JSON schema
    // Supports both Vertex AI Express Mode keys (AQ.*) and Google AI Studio keys (AIza*)
    const ai = apiKey.startsWith('AQ.')
      ? new GoogleGenAI({ vertexai: true, apiKey })
      : new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Estimate the nutritional macros accurately for this meal. Return realistic numbers based on standard USDA / nutrition label portions for: "${description}"`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            kcal: { type: Type.INTEGER, description: 'Total calories in kcal' },
            protein_g: { type: Type.NUMBER, description: 'Protein in grams' },
            carbs_g: {
              type: Type.NUMBER,
              description: 'Total carbohydrates in grams',
            },
            fats_g: { type: Type.NUMBER, description: 'Total fat in grams' },
            fiber_g: {
              type: Type.NUMBER,
              description: 'Dietary fiber in grams',
            },
          },
          required: ['kcal', 'protein_g', 'carbs_g', 'fats_g', 'fiber_g'],
        },
      },
    });

    if (!response.text) {
      return NextResponse.json(
        { error: 'Gemini returned an empty response. Please try again.' },
        { status: 502 }
      );
    }

    const macros = JSON.parse(response.text) as ParsedMacros;

    // 3. Save straight into Supabase PostgreSQL
    const { data, error } = await supabase
      .from('meals')
      .insert({
        logged_date,
        meal_type,
        description,
        kcal: Math.max(0, Math.round(Number(macros.kcal) || 0)),
        protein_g: Math.max(0, Number((Number(macros.protein_g) || 0).toFixed(1))),
        carbs_g: Math.max(0, Number((Number(macros.carbs_g) || 0).toFixed(1))),
        fats_g: Math.max(0, Number((Number(macros.fats_g) || 0).toFixed(1))),
        fiber_g: Math.max(0, Number((Number(macros.fiber_g) || 0).toFixed(1))),
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ meal: data });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to parse meal macros';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
