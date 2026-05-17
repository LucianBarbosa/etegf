// AI-powered vehicle photo analyzer (Lovable AI / Gemini)
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { imageBase64 } = await req.json();
    if (!imageBase64) {
      return new Response(JSON.stringify({ error: "imageBase64 required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const dataUrl = imageBase64.startsWith("data:")
      ? imageBase64
      : `data:image/jpeg;base64,${imageBase64}`;

    const systemPrompt = `Você é um especialista em visão computacional para um sistema brasileiro de controle de pátio veicular. Sua tarefa principal é fazer OCR de PLACAS DE VEÍCULOS BRASILEIRAS e identificar características do carro.

REGRAS PARA A PLACA (CRÍTICO):
- Faça OCR cuidadoso da placa visível na foto. Use zoom mental se necessário.
- Formatos válidos:
  * Mercosul (atual): 3 letras + 1 número + 1 letra + 2 números (ex: ABC1D23, BRA2E19)
  * Antigo: 3 letras + 4 números (ex: ABC1234)
- Sempre em MAIÚSCULAS, sem traços, sem espaços.
- Atenção a confusões comuns: O vs 0, I vs 1, B vs 8, S vs 5, Z vs 2, G vs 6.
- Se a placa NÃO estiver legível ou visível, retorne string vazia (NUNCA invente).

DEMAIS CAMPOS:
- model: marca + modelo conforme visível (ex: "Volkswagen Gol", "Fiat Strada", "Honda Civic"). Se incerto, retorne apenas a marca.
- color: cor predominante da carroceria em português (ex: "Branco", "Prata", "Preto", "Vermelho").
- estimatedSpot: descrição curta do local na foto (ex: "Setor coberto", "Vaga ao lado do portão", "Pátio aberto", "Próximo à entrada").
- description: observações úteis (estado do veículo, contexto, ex: "Sob teto, ao lado de outro carro branco", "Estacionado em vaga demarcada").

Use a função extract_vehicle. Não escreva texto fora da chamada da função.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: [
              { type: "text", text: "Analise este veículo. Faça OCR da placa com máxima precisão e extraia os demais dados." },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "extract_vehicle",
              description: "Extrai dados do veículo da imagem.",
              parameters: {
                type: "object",
                properties: {
                  plate: { type: "string", description: "Placa brasileira em MAIÚSCULAS sem traço (ex: ABC1D23 ou ABC1234). String vazia se ilegível." },
                  model: { type: "string", description: "Marca e modelo (ex: Volkswagen Gol)" },
                  color: { type: "string", description: "Cor predominante em português" },
                  estimatedSpot: { type: "string", description: "Local/vaga estimado a partir da foto" },
                  description: { type: "string", description: "Observações curtas sobre o contexto" },
                },
                required: ["plate", "model", "color", "estimatedSpot", "description"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "extract_vehicle" } },
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      console.error("AI gateway error:", response.status, text);
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Limite de requisições atingido. Tente novamente em instantes." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Créditos de IA esgotados. Adicione créditos ao workspace." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: "Falha na análise por IA" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const toolCall = data?.choices?.[0]?.message?.tool_calls?.[0];
    const args = toolCall?.function?.arguments ? JSON.parse(toolCall.function.arguments) : {};

    return new Response(JSON.stringify({ result: args }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("analyze-vehicle error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
