/**
 * Pembantu tes: membentuk balasan tiruan API Converse Bedrock.
 *
 * Bentuk mengikuti dokumentasi Converse: keluaran terstruktur datang sebagai
 * blok `toolUse` dengan `stopReason: "tool_use"`.
 */

export function bodyBedrock(namaAlat: string, input: unknown, stopReason = "tool_use") {
  return {
    stopReason,
    output: {
      message: {
        role: "assistant",
        content: [{ toolUse: { toolUseId: "tiruan-1", name: namaAlat, input } }],
      },
    },
  };
}

/** Objek mirip `Response` yang cukup untuk `panggilModel`. */
export function balasanBedrock(namaAlat: string, input: unknown, stopReason = "tool_use") {
  return { ok: true, json: async () => bodyBedrock(namaAlat, input, stopReason) };
}
