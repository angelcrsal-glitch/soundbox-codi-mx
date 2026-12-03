import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  ClipboardList,
  ShieldCheck,
  Volume2,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="flex flex-col gap-5">
      {/* Cabecera morada con gradiente suave */}
      <header className="bg-purple-header rounded-b-[2rem] px-5 pb-7 pt-6 text-white shadow-lg shadow-purple-900/15">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3.5 py-1 text-xs font-extrabold tracking-wide text-white">
          <Volume2 className="h-4 w-4" />
          Cobro Fácil con Voz • Sin Comisiones
        </span>
        <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight">
          Taquería El Paisa
        </h1>
        <p className="mt-1.5 text-base font-medium text-purple-100">
          Cobra en segundos con código QR. Tu celular te avisa en voz alta
          cuando el pago ya cayó.
        </p>
      </header>

      <div className="flex flex-col gap-4 px-4">
        {/* Botón principal gigante */}
        <Link
          href="/caja"
          className="bg-purple-cta tap-target flex items-center justify-between rounded-3xl p-5 text-white shadow-xl shadow-purple-700/25 active:scale-[0.98]"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#5F259F] shadow-sm">
              <Calculator className="h-8 w-8" />
            </div>
            <div>
              <p className="text-xl font-black">Empezar a Cobrar</p>
              <p className="text-sm font-semibold text-purple-100">
                Números grandes y dictado por voz
              </p>
            </div>
          </div>
          <ArrowRight className="h-7 w-7 shrink-0" />
        </Link>

        {/* Acceso a Mis Ventas */}
        <Link
          href="/dueno"
          className="flex items-center justify-between rounded-3xl border-2 border-[#DDD0FA] bg-white p-4 shadow-sm active:bg-[#F3EEFF]"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3EEFF] text-[#5F259F]">
              <ClipboardList className="h-6 w-6" />
            </div>
            <div>
              <p className="text-base font-black text-[#1F1235]">
                Ver Mis Ventas de Hoy
              </p>
              <p className="text-sm text-[#5E4B7B]">
                Cuánto se ha cobrado y cuánto ahorraste
              </p>
            </div>
          </div>
          <ArrowRight className="h-6 w-6 text-[#7C3AED]" />
        </Link>

        {/* Aviso sencillo de bocina en celular (pre-ESP32) */}
        <Link
          href="/hardware"
          className="bg-lavender-pill flex items-start gap-3.5 rounded-3xl border border-[#C4B5FD] p-4 active:opacity-90"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#5F259F] text-white">
            <Volume2 className="h-6 w-6" />
          </div>
          <div>
            <p className="text-base font-black text-[#3B146B]">
              Bocina lista en tu celular
            </p>
            <p className="mt-0.5 text-sm leading-snug text-[#5E4B7B]">
              Mientras armas tu cajita física de mostrador, este teléfono ya
              anuncia cada pago en voz alta. Toca aquí para probar el sonido.
            </p>
          </div>
        </Link>

        {/* Regla de oro antifraude */}
        <section className="rounded-3xl border border-[#DDD0FA] bg-white p-4">
          <div className="flex items-center gap-2 text-base font-black text-[#5F259F]">
            <ShieldCheck className="h-5 w-5" />
            <span>Regla sencilla para no perder dinero</span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-[#5E4B7B]">
            No confíes en capturas de pantalla del cliente.{" "}
            <strong className="text-[#1F1235]">
              Entrega el pedido hasta que la pantalla se ponga VERDE y escuches
              la voz de pago recibido.
            </strong>
          </p>
        </section>
      </div>
    </div>
  );
}
