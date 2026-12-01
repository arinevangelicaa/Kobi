import { redirect } from "next/navigation";

import ProfilView from "@/components/profile/profil-view";
import { auth } from "@/lib/auth";
import type { DataProfil } from "@/lib/profile-client";
import { dapatkanJadwal, dapatkanProfil } from "@/lib/services/profile";
import { dapatkanStatistikProfil } from "@/lib/services/profile-stats";

export const metadata = { title: "Profil | Kobi" };

export default async function ProfilPage() {
  const sesi = await auth();
  if (!sesi?.user?.id) redirect("/login?callbackUrl=%2Fprofil");

  const userId = sesi.user.id;
  const [statistik, profil, jadwal] = await Promise.all([
    dapatkanStatistikProfil(userId).catch((error: unknown) => {
      console.error("Gagal mengambil statistik profil", error);
      return null;
    }),
    dapatkanProfil(userId).catch((error: unknown) => {
      console.error("Gagal mengambil profil", error);
      return null;
    }),
    dapatkanJadwal(userId).catch((error: unknown) => {
      console.error("Gagal mengambil jadwal kuliah", error);
      return null;
    }),
  ]);

  // Hanya bidang yang dipakai klien; bila gagal, klien memuat sendiri lewat API.
  const profilAwal: DataProfil | null = profil && {
    user: {
      nama: profil.user.nama,
      email: profil.user.email,
      tanggal_lahir: profil.user.tanggal_lahir,
      jenis_kelamin: profil.user.jenis_kelamin as DataProfil["user"]["jenis_kelamin"],
      berat_badan_kg: profil.user.berat_badan_kg,
      tinggi_badan_cm: profil.user.tinggi_badan_cm,
      preferensi_anggaran: profil.user.preferensi_anggaran,
    },
    nutrition_target: profil.nutrition_target,
  };

  return <ProfilView statistik={statistik} profilAwal={profilAwal} jadwalAwal={jadwal} />;
}
