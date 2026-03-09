import { GoogleGenAI } from "@google/genai";

// Initialize Gemini Client
// We use a singleton pattern or just export the functions that use a fresh client if needed.
// However, since the API key is in process.env, we can instantiate it once.

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface MaterialItem {
  id: string;
  category: 'Linear' | 'Panel' | 'Block' | 'Connector' | 'Other';
  name: string;
  quantityEstimate: string;
  confidence: number;
}

export interface MaterialPassportItem extends MaterialItem {
  strengthGrade: 'High' | 'Medium' | 'Low';
  qualityScore: number; // 1-100
  suggestedUse: string;
  durability: string;
  weight: string;
}

export interface FeasibilityResult {
  isSufficient: boolean;
  analysis: string;
  alternativeSuggestion?: string;
}

/**
 * Phase 1: Identify materials from an image
 */
export async function identifyMaterials(imageBase64: string): Promise<MaterialItem[]> {
  try {
    const prompt = `
      Analyze this image of construction waste. 
      Identify the distinct materials present.
      Categorize them into: Linear Members (pipes, rebar, beams), Panels (plywood, glass, drywall), Blocks (bricks, concrete chunks, stones), or Connectors (nails, screws, brackets).
      
      Return a JSON array where each object has:
      - category: One of the categories above.
      - name: Specific name of the material (e.g., "Rusted Rebar", "Broken Red Brick").
      - quantityEstimate: An estimation of quantity visible (e.g., "approx 10 pieces", "2 sq meters").
      - confidence: A number between 0 and 1 indicating confidence.
      
      Output ONLY valid JSON.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [
          { inlineData: { mimeType: "image/jpeg", data: imageBase64 } },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: "application/json"
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from Gemini");
    
    // Clean markdown code blocks if present
    const cleanText = text.replace(/```json\n?|\n?```/g, "").trim();
    
    // Parse JSON
    const data = JSON.parse(cleanText);
    
    // Add IDs
    return data.map((item: any, index: number) => ({
      ...item,
      id: `MAT-${String(index + 1).padStart(2, '0')}`
    }));

  } catch (error) {
    console.error("Error identifying materials:", error);
    throw error;
  }
}

/**
 * Phase 2: Generate Material Passport
 */
export async function generateMaterialPassport(materials: MaterialItem[]): Promise<MaterialPassportItem[]> {
  try {
    const prompt = `
      Act as a Structural Engineer and Material Auditor.
      Evaluate the following list of construction waste materials:
      ${JSON.stringify(materials)}

      For EACH material, generate a "Material Passport" assessment.
      
      Return a JSON array extending the input objects with:
      - strengthGrade: 'High', 'Medium', or 'Low' based on architectural standards.
      - qualityScore: Integer 1-100 based on likely condition of waste.
      - suggestedUse: e.g., "Load-bearing", "Decorative", "Infill", "Cladding".
      - durability: Short description (e.g., "High, weather resistant").
      - weight: Short description (e.g., "Heavy", "Lightweight").

      Output ONLY valid JSON.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from Gemini");

    const cleanText = text.replace(/```json\n?|\n?```/g, "").trim();
    return JSON.parse(cleanText);

  } catch (error) {
    console.error("Error generating passport:", error);
    throw error;
  }
}

/**
 * Phase 3: Feasibility Check
 */
export async function checkFeasibility(
  targetProduct: string, 
  passportData: MaterialPassportItem[]
): Promise<FeasibilityResult> {
  try {
    const prompt = `
      Act as a Circular Design Architect.
      User wants to build: "${targetProduct}".
      
      Available Materials (Passport Data):
      ${JSON.stringify(passportData)}

      Task:
      1. Estimate the required volume and strength for a "${targetProduct}".
      2. Compare with available materials.
      
      Logic Constraints:
      - **Furniture (Tables, Chairs, Benches):** Generally ACCEPT as feasible unless materials are critically low (e.g., < 5 pieces).
      - **Large Scale (Buildings, Pavilions, Shelters):** REJECT if materials are insufficient in quantity or strength (need High strength/Heavy weight).
      
      Output Logic:
      - If Sufficient: isSufficient = true.
      - If Insufficient: isSufficient = false. Propose a "Downcycled Alternative" (smaller scale) that CAN be built with these specific materials.
      
      Return JSON:
      {
        "isSufficient": boolean,
        "analysis": "Brief explanation. If downgraded, explain why.",
        "alternativeSuggestion": "Name of alternative product (only if insufficient)"
      }
    `;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from Gemini");

    const cleanText = text.replace(/```json\n?|\n?```/g, "").trim();
    return JSON.parse(cleanText);

  } catch (error) {
    console.error("Error checking feasibility:", error);
    throw error;
  }
}

/**
 * Phase 4: Generate Visualization
 */
export async function generateVisualization(
  productName: string, 
  materials: MaterialPassportItem[]
): Promise<string> {
  try {
    const materialListString = materials.map(m => m.name).join(", ");
    
    // Strict prompt constraint from user
    const prompt = `A photorealistic architectural visualization of a ${productName} made ONLY from [${materialListString}]. 
    NO additional materials. 
    Raw and reclaimed textures must be visible. 
    Background is a clean studio or construction site. 
    Focus on the joinery and raw textures of the waste.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: {
        parts: [{ text: prompt }]
      }
    });

    for (const candidate of response.candidates || []) {
      for (const part of candidate.content.parts) {
        if (part.inlineData) {
          return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
      }
    }

    throw new Error("No image generated");

  } catch (error) {
    console.error("Error generating visualization with Gemini, falling back to Unsplash:", error);
    // Fallback to Unsplash if image generation fails (e.g., due to quota)
    // Using a generic search term based on the product name
    const searchTerm = encodeURIComponent(productName.split(' ')[0] || 'furniture');
    return `https://source.unsplash.com/featured/800x600/?${searchTerm},recycled,wood`;
  }
}
