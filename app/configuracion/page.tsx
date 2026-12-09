"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  FileText,
  Headphones,
  Landmark,
  Lock,
  MonitorSmartphone,
  Plus,
  ShieldCheck,
  Store,
  Trash2,
  User,
  Users,
  Wifi,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/mobile/BrandLogo";
import {
  resetMerchantConfig,
  useMerchantConfig,
} from "@/lib/merchant-config";

type ActiveSheet =
  | null
  | "facturacion"
  | "soporte"
  | "personal"
  | "bancaria"
  | "negocio"
  | "colaboradores"
  | "dispositivos"
  | "seguridad"
  | "privacidad";

interface HardwareHealth {
  mqtt_configured: boolean;
  pey_live_configured: boolean;
  supabase_configured: boolean;
  topic_prefix?: string;
}

export default function ConfiguracionPage() {
  const { config, updateConfig } = useMerchantConfig();
  const [sheet, setSheet] = useState<ActiveSheet>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [hardware, setHardware] = useState<HardwareHealth | null>(null);

  // Estados de formularios en las hojas modales
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [clabe, setClabe] = useState("");
  const [bankName, setBankName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessCategory, setBusinessCategory] = useState("");
  const [businessAddress, setBusinessAddress] = useState("");
  const [newCollab, setNewCollab] = useState("");
  const [deviceCode, setDeviceCode] = useState("puesto01");
  const [deviceName, setDeviceName] = useState("");
  const [pinDraft, setPinDraft] = useState("");
  const [biometricsDraft, setBiometricsDraft] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    fetch("/api/v1/hardware/test", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { hardware?: HardwareHealth } | null) => {
        if (data?.hardware) setHardware(data.hardware);
      })
      .catch(() => undefined);
  }, []);

  const openSheet = (target: ActiveSheet) => {
    setSavedNotice(null);
    if (target === "personal") {
      setOwnerName(config.ownerName);
      setOwnerEmail(config.ownerEmail);
      setOwnerPhone(config.ownerPhone);
    } else if (target === "bancaria") {
      setClabe(config.clabe);
      setBankName(config.bankName);
    } else if (target === "negocio") {
      setBusinessName(config.businessName);
      setBusinessCategory(config.businessCategory);
      setBusinessAddress(config.businessAddress);
    } else if (target === "dispositivos") {
      setDeviceCode("puesto01");
      setDeviceName("");
    } else if (target === "seguridad") {
      setPinDraft(config.securityPin);
      setBiometricsDraft(config.biometricsEnabled);
    }
    setSheet(target);
  };

  const flashSaved = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSheet(null), 700);
  };

  const addCollaborator = () => {
    const clean = newCollab.trim().slice(0, 40);
    if (!clean) return;
    if (config.collaborators.includes(clean)) {
      setNewCollab("");
      return;
    }
    updateConfig((prev) => ({
      ...prev,
      collaborators: [...prev.collaborators, clean],
    }));
    setNewCollab("");
  };

  const removeCollaborator = (name: string) => {
    if (config.collaborators.length <= 1) return;
    updateConfig((prev) => ({
      ...prev,
      collaborators: prev.collaborators.filter((c) => c !== name),
    }));
  };

  const linkEsp32Device = () => {
    const cleanId = deviceCode
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "");
    if (!cleanId) return;
    const cleanName = deviceName.trim() || `Soundbox ${cleanId}`;

    updateConfig((prev) => {
      const others = prev.devices.filter((d) => d.id !== cleanId);
      return {
        ...prev,
        devices: [
          ...others,
          {
            id: cleanId,
            name: cleanName,
            connected: Boolean(hardware?.mqtt_configured),
            addedAt: new Date().toISOString(),
          },
        ],
      };
    });
    setDeviceName("");
    setSavedNotice("Soundbox vinculada a tu cuenta.");
  };

  const removeDevice = (id: string) => {
    updateConfig((prev) => ({
      ...prev,
      devices: prev.devices.filter((d) => d.id !== id),
    }));
  };

  const menuItems: {
    id: Exclude<ActiveSheet, null | "facturacion" | "soporte">;
    title: string;
    subtitle: string;
    icon: typeof User;
  }[] = [
    {
      id: "personal",
      title: "Información personal",
      subtitle: config.ownerName
        ? `${config.ownerName} • Información de acceso.`
        : "Información de tu cuenta y acceso.",
      icon: User,
    },
    {
      id: "bancaria",
      title: "Información bancaria",
      subtitle:
        config.clabe.length === 18
          ? `CLABE terminación •••• ${config.clabe.slice(-4)}`
          : "Configura tu cuenta CLABE para recibir tus ventas.",
      icon: Landmark,
    },
    {
      id: "negocio",
      title: "Información de negocio",
      subtitle: config.businessName
        ? config.businessName
        : "Administra nombre comercial, giro y dirección.",
      icon: Store,
    },
    {
      id: "colaboradores",
      title: "Colaboradores",
      subtitle: `${config.collaborators.length} ${
        config.collaborators.length === 1
          ? "colaborador activo"
          : "colaboradores activos"
      } en caja.`,
      icon: Users,
    },
    {
      id: "dispositivos",
      title: "Dispositivos",
      subtitle:
        config.devices.length > 0
          ? `${config.devices.length} Soundbox ESP32 vinculada(s).`
          : "Conecta y revisa el estatus de tu Soundbox ESP32.",
      icon: MonitorSmartphone,
    },
    {
      id: "seguridad",
      title: "Seguridad",
      subtitle: config.securityPin
        ? "PIN configurado y protección activa."
        : "PIN de acceso y protección antifraude.",
      icon: Lock,
    },
    {
      id: "privacidad",
      title: "Aviso de privacidad",
      subtitle: "Lee cómo protegemos tus datos y tus cobros.",
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="flex flex-col bg-white pb-8">
      {/* Dos accesos rápidos superiores estilo Clip */}
      <div className="grid grid-cols-2 gap-3 bg-[#F7F8FA] px-4 pt-5 pb-4">
        <button
          type="button"
          onClick={() => openSheet("facturacion")}
          className="card-clean flex items-center gap-2.5 rounded-2xl px-3.5 py-3.5 text-left transition active:scale-[0.98]"
        >
          <FileText className="h-4 w-4 shrink-0 text-[#4F46E5]" />
          <span className="text-sm font-bold text-[#0F172A]">Comprobantes</span>
        </button>

        <button
          type="button"
          onClick={() => openSheet("soporte")}
          className="card-clean flex items-center gap-2.5 rounded-2xl px-3.5 py-3.5 text-left transition active:scale-[0.98]"
        >
          <Headphones className="h-4 w-4 shrink-0 text-[#4F46E5]" />
          <span className="text-sm font-bold text-[#0F172A]">Soporte 24/7</span>
        </button>
      </div>

      <div className="h-2 bg-[#F2F4F7]" />

      {/* Bloque principal de Configuración */}
      <section className="px-4 pt-5 pb-4">
        <h1 className="mb-3 text-xl font-black tracking-tight text-[#0F172A]">
          Configuración
        </h1>

        <div className="divide-y divide-[#F2F4F7]">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openSheet(item.id)}
                className="flex w-full items-center gap-3.5 py-3.5 text-left transition active:bg-[#F9FAFB]"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F2F4F7] text-[#0F172A]">
                  <Icon className="h-5 w-5 stroke-[1.8]" />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-bold text-[#0F172A]">
                    {item.title}
                  </p>
                  <p className="truncate text-xs font-medium text-[#64748B]">
                    {item.subtitle}
                  </p>
                </div>

                <ChevronRight className="h-4 w-4 shrink-0 text-[#94A3B8]" />
              </button>
            );
          })}
        </div>
      </section>

      <div className="h-2 bg-[#F2F4F7]" />

      {/* Cerrar sesión + logo discreto en miniatura */}
      <section className="px-4 pt-5">
        <button
          type="button"
          onClick={() => setConfirmLogout(true)}
          className="w-full rounded-2xl border border-[#CBD5E1] bg-white py-3.5 text-sm font-bold text-[#475569] transition active:scale-[0.99] active:bg-[#F8FAFC]"
        >
          Cerrar sesión
        </button>

        <div className="mt-5 flex items-center gap-2 text-xs font-medium text-[#94A3B8]">
          <BrandLogo size="xs" />
          <span>soundbox · v. 1.0.0</span>
        </div>
      </section>

      {/* Hoja modal inferior para cada opción de Configuración */}
      {sheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 sm:items-center sm:p-4">
          <div className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-black text-[#0F172A]">
                {sheet === "facturacion" && "Comprobantes y datos fiscales"}
                {sheet === "soporte" && "Soporte 24/7"}
                {sheet === "personal" && "Información personal"}
                {sheet === "bancaria" && "Información bancaria"}
                {sheet === "negocio" && "Información de negocio"}
                {sheet === "colaboradores" && "Colaboradores"}
                {sheet === "dispositivos" && "Dispositivos Soundbox ESP32"}
                {sheet === "seguridad" && "Seguridad y PIN"}
                {sheet === "privacidad" && "Aviso de privacidad"}
              </h2>
              <button
                type="button"
                onClick={() => setSheet(null)}
                aria-label="Cerrar"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F2F4F7] text-[#475569]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {savedNotice && (
              <div className="mb-4 flex items-center gap-2 rounded-2xl bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-bold text-[#047857]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{savedNotice}</span>
              </div>
            )}

            {sheet === "personal" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateConfig({
                    ownerName: ownerName.trim(),
                    ownerEmail: ownerEmail.trim(),
                    ownerPhone: ownerPhone.trim(),
                  });
                  flashSaved("Datos personales guardados.");
                }}
                className="space-y-3"
              >
                <label className="block text-xs font-bold text-[#475569]">
                  Nombre completo
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Tu nombre"
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-bold text-[#475569]">
                  Correo electrónico
                  <input
                    type="email"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    placeholder="correo@tu-negocio.mx"
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-bold text-[#475569]">
                  Teléfono celular (10 dígitos)
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={ownerPhone}
                    onChange={(e) =>
                      setOwnerPhone(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="5512345678"
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  className="bg-brand-cta mt-2 w-full rounded-full py-3.5 text-sm font-extrabold text-white"
                >
                  Guardar cambios
                </button>
              </form>
            )}

            {sheet === "bancaria" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateConfig({
                    clabe: clabe.trim(),
                    bankName: bankName.trim(),
                  });
                  flashSaved("Cuenta CLABE actualizada.");
                }}
                className="space-y-3"
              >
                <p className="rounded-2xl bg-[#EEF2FF] p-3 text-xs font-semibold leading-relaxed text-[#3730A3]">
                  Los pagos CoDi® se liquidan directo a tu cuenta bancaria
                  vinculada en la pasarela sin retenciones ni comisiones.
                </p>
                <label className="block text-xs font-bold text-[#475569]">
                  Banco receptor
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="Ej. BBVA, Hey Banco, Santander"
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-bold text-[#475569]">
                  Cuenta CLABE (18 dígitos)
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={18}
                    value={clabe}
                    onChange={(e) => setClabe(e.target.value.replace(/\D/g, ""))}
                    placeholder="18 dígitos"
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 font-mono text-sm font-bold tracking-wider text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  className="bg-brand-cta mt-2 w-full rounded-full py-3.5 text-sm font-extrabold text-white"
                >
                  Guardar cuenta CLABE
                </button>
              </form>
            )}

            {sheet === "negocio" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateConfig({
                    businessName: businessName.trim(),
                    businessCategory: businessCategory.trim(),
                    businessAddress: businessAddress.trim(),
                  });
                  flashSaved("Datos del negocio actualizados.");
                }}
                className="space-y-3"
              >
                <label className="block text-xs font-bold text-[#475569]">
                  Nombre comercial del negocio
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Ej. Cafetería Centro"
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-bold text-[#475569]">
                  Giro o categoría
                  <input
                    type="text"
                    value={businessCategory}
                    onChange={(e) => setBusinessCategory(e.target.value)}
                    placeholder="Ej. Alimentos, Abarrotes, Servicios"
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-bold text-[#475569]">
                  Dirección o sucursal
                  <input
                    type="text"
                    value={businessAddress}
                    onChange={(e) => setBusinessAddress(e.target.value)}
                    placeholder="Calle, colonia o sucursal"
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  className="bg-brand-cta mt-2 w-full rounded-full py-3.5 text-sm font-extrabold text-white"
                >
                  Guardar negocio
                </button>
              </form>
            )}

            {sheet === "colaboradores" && (
              <div className="space-y-4">
                <p className="text-xs font-medium text-[#64748B]">
                  Los colaboradores aparecen en el selector de la caja para
                  identificar quién realizó cada cobro.
                </p>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCollab}
                    onChange={(e) => setNewCollab(e.target.value)}
                    placeholder="Nombre o caja (ej. Caja 2)"
                    className="flex-1 rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addCollaborator}
                    className="bg-brand-cta flex items-center gap-1 rounded-xl px-4 py-2.5 text-xs font-extrabold text-white"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Agregar</span>
                  </button>
                </div>

                <div className="divide-y divide-[#F2F4F7] rounded-2xl border border-[#EAECF0]">
                  {config.collaborators.map((name) => (
                    <div
                      key={name}
                      className="flex items-center justify-between px-3.5 py-3"
                    >
                      <span className="text-sm font-bold text-[#0F172A]">
                        {name}
                      </span>
                      {config.collaborators.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeCollaborator(name)}
                          aria-label={`Eliminar ${name}`}
                          className="rounded-lg p-1.5 text-[#EF4444] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {sheet === "dispositivos" && (
              <div className="space-y-4">
                {/* Estado actual del servidor MQTT / Red */}
                <div className="flex items-center justify-between rounded-2xl border border-[#EAECF0] bg-[#F8FAFC] p-3.5">
                  <div className="flex items-center gap-2.5">
                    <Wifi
                      className={`h-5 w-5 ${
                        hardware?.mqtt_configured
                          ? "text-[#10B981]"
                          : "text-[#64748B]"
                      }`}
                    />
                    <div>
                      <p className="text-xs font-extrabold text-[#0F172A]">
                        Nube de audio en tiempo real
                      </p>
                      <p className="text-[11px] font-medium text-[#64748B]">
                        {hardware?.mqtt_configured
                          ? "Canal MQTT TLS listo para anunciar cobros"
                          : "En espera de configuración"}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                      hardware?.mqtt_configured
                        ? "bg-[#ECFDF5] text-[#047857]"
                        : "bg-[#F2F4F7] text-[#64748B]"
                    }`}
                  >
                    {hardware?.mqtt_configured ? "Activo" : "Pendiente"}
                  </span>
                </div>

                {/* Lista de dispositivos vinculados */}
                {config.devices.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                      Mis Soundboxes
                    </p>
                    {config.devices.map((dev) => (
                      <div
                        key={dev.id}
                        className="flex items-center justify-between rounded-2xl border border-[#EAECF0] px-3.5 py-3"
                      >
                        <div>
                          <p className="text-sm font-bold text-[#0F172A]">
                            {dev.name}
                          </p>
                          <p className="text-[11px] font-medium text-[#64748B]">
                            ID: {dev.id} • canal activo
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeDevice(dev.id)}
                          aria-label={`Desvincular ${dev.name}`}
                          className="rounded-lg p-1.5 text-[#EF4444] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Flujo guiado en 3 pasos sin cable USB */}
                <div className="rounded-2xl border border-[#E0E7FF] bg-[#EEF2FF]/60 p-3.5">
                  <p className="text-xs font-black text-[#3730A3]">
                    Cómo vincular tu Soundbox ESP32 sin cables:
                  </p>
                  <ol className="mt-2 space-y-1.5 text-xs font-medium text-[#334155]">
                    <li>
                      1. Enciende tu bocina; si aún no tiene WiFi guardado,
                      abre su red temporal <strong>Soundbox-Setup</strong> desde
                      tu celular.
                    </li>
                    <li>
                      2. Elige el WiFi de tu negocio e ingresa tu contraseña una
                      sola vez (portal cautivo en el navegador).
                    </li>
                    <li>
                      3. Registra aquí el código de tu bocina para vincular los
                      avisos de pago:
                    </li>
                  </ol>
                </div>

                <div className="space-y-2.5">
                  <label className="block text-xs font-bold text-[#475569]">
                    Código de dispositivo (tópico)
                    <input
                      type="text"
                      value={deviceCode}
                      onChange={(e) => setDeviceCode(e.target.value)}
                      placeholder="Ej. puesto01"
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 font-mono text-sm font-bold text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs font-bold text-[#475569]">
                    Nombre en mostrador
                    <input
                      type="text"
                      value={deviceName}
                      onChange={(e) => setDeviceName(e.target.value)}
                      placeholder="Ej. Bocina Mostrador 1"
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={linkEsp32Device}
                    className="bg-brand-cta w-full rounded-full py-3.5 text-sm font-extrabold text-white"
                  >
                    Vincular Soundbox
                  </button>
                </div>
              </div>
            )}

            {sheet === "seguridad" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateConfig({
                    securityPin: pinDraft.trim(),
                    biometricsEnabled: biometricsDraft,
                  });
                  flashSaved("Preferencias de seguridad guardadas.");
                }}
                className="space-y-4"
              >
                <label className="block text-xs font-bold text-[#475569]">
                  PIN rápido de administrador (4 dígitos)
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={pinDraft}
                    onChange={(e) =>
                      setPinDraft(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="••••"
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 font-mono text-lg font-black tracking-[0.4em] text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
                  />
                </label>

                <label className="flex items-center justify-between rounded-2xl border border-[#EAECF0] px-3.5 py-3">
                  <div>
                    <p className="text-sm font-bold text-[#0F172A]">
                      Confirmación doble en mostrador
                    </p>
                    <p className="text-xs font-medium text-[#64748B]">
                      Pantalla verde + voz antes de entregar
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={biometricsDraft}
                    onChange={(e) => setBiometricsDraft(e.target.checked)}
                    className="h-5 w-5 accent-[#4F46E5]"
                  />
                </label>

                <button
                  type="submit"
                  className="bg-brand-cta w-full rounded-full py-3.5 text-sm font-extrabold text-white"
                >
                  Guardar seguridad
                </button>
              </form>
            )}

            {sheet === "facturacion" && (
              <div className="space-y-3 text-xs font-medium leading-relaxed text-[#475569]">
                <p>
                  Cada cobro liquidado por CoDi® genera un identificador único
                  de transacción y comprobante compartible por WhatsApp.
                </p>
                <p>
                  Los ingresos caen directo a tu cuenta bancaria registrada sin
                  comisiones de intermediación sobre la venta.
                </p>
              </div>
            )}

            {sheet === "soporte" && (
              <div className="space-y-3">
                <p className="text-xs font-medium leading-relaxed text-[#475569]">
                  ¿Necesitas ayuda para vincular tu cuenta CoDi® o configurar tu
                  bocina ESP32 en tu red WiFi? Escríbenos directo.
                </p>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    "Hola, necesito soporte con mi terminal Soundbox CoDi®."
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-brand-cta flex w-full items-center justify-center rounded-full py-3.5 text-sm font-extrabold text-white"
                >
                  Contactar soporte por WhatsApp
                </a>
              </div>
            )}

            {sheet === "privacidad" && (
              <div className="space-y-3 text-xs font-medium leading-relaxed text-[#475569]">
                <p>
                  Soundbox utiliza comunicación cifrada TLS para transmitir
                  avisos de confirmación hacia tu bocina y pasarela bancaria.
                </p>
                <p>
                  La configuración de tu negocio se guarda de manera segura en
                  tu dispositivo. No almacenamos contraseñas bancarias ni CVV.
                </p>
                <p className="text-[11px] text-[#94A3B8]">
                  CoDi® y Cobro Digital son marcas registradas de Banco de
                  México.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirmación de cierre de sesión */}
      {confirmLogout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl">
            <h3 className="text-base font-black text-[#0F172A]">
              ¿Restablecer sesión en este dispositivo?
            </h3>
            <p className="mt-2 text-xs font-medium leading-relaxed text-[#64748B]">
              Se limpiarán los datos locales del negocio, colaboradores y
              dispositivos guardados en este navegador.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmLogout(false)}
                className="rounded-full border border-[#CBD5E1] py-2.5 text-xs font-bold text-[#475569]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  resetMerchantConfig();
                  setConfirmLogout(false);
                }}
                className="rounded-full bg-[#EF4444] py-2.5 text-xs font-extrabold text-white"
              >
                Sí, cerrar sesión
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
