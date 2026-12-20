import { describe, expect, it } from "vitest";
import {
  chooseInvitationOrigin,
  detectedInvitationOrigin,
  invitationUrl,
  normalizeInvitationOrigin,
} from "./invitation";

describe("invitación por modo de partida", () => {
  it("conserva la dirección LAN para partidas locales", () => {
    expect(normalizeInvitationOrigin("http://192.168.1.10:8088", "LOCAL")).toBe(
      "http://192.168.1.10:8088",
    );
    expect(invitationUrl("http://192.168.1.10:8088", "ABC123", "LOCAL")).toBe(
      "http://192.168.1.10:8088/#/join/ABC123",
    );
    expect(normalizeInvitationOrigin("http://localhost:8088", "LOCAL")).toBe(
      null,
    );
  });

  it("para online solo ofrece un origen HTTPS público sin credenciales", () => {
    expect(
      normalizeInvitationOrigin("https://mesa.trycloudflare.com", "ONLINE"),
    ).toBe("https://mesa.trycloudflare.com");
    for (const address of [
      "http://mesa.trycloudflare.com",
      "https://localhost:8088",
      "https://192.168.1.10",
      "https://10.0.0.2",
      "https://usuario:clave@mesa.trycloudflare.com",
      "https://mesa.trycloudflare.com/path",
      "https://mesa.trycloudflare.com/?token=secreto",
      "https://mesa.trycloudflare.com/#/session",
    ]) {
      expect(normalizeInvitationOrigin(address, "ONLINE")).toBe(null);
    }
  });

  it("usa el enlace actual del túnel y conserva uno elegido al volver desde localhost", () => {
    expect(
      chooseInvitationOrigin({
        mode: "ONLINE",
        currentOrigin: "https://actual.trycloudflare.com",
        savedOrigin: "https://anterior.trycloudflare.com",
      }),
    ).toBe("https://actual.trycloudflare.com");
    expect(
      chooseInvitationOrigin({
        mode: "ONLINE",
        currentOrigin: "http://localhost:8088",
        savedOrigin: "https://mesa.trycloudflare.com",
      }),
    ).toBe("https://mesa.trycloudflare.com");
  });
});

describe("dirección de la mesa en la red actual", () => {
  const now = 1_800_000_000_000;
  const loopback = "http://localhost:8088";
  const savedOrigin = "http://192.168.1.7:8088";
  const configuredOrigin = "http://192.168.1.8:8088";
  const local = {
    mode: "LOCAL",
    currentOrigin: loopback,
    savedOrigin,
    configuredOrigin,
  } as const;
  const detect = (ip: string, updatedAt = now, origin = loopback) =>
    detectedInvitationOrigin({ ip, updatedAt }, origin, now);

  it("al cambiar de Wi-Fi, el enlace del QR reemplaza tanto la LAN guardada como la de compilación", () => {
    const invite = (ip: string) =>
      invitationUrl(
        chooseInvitationOrigin({ ...local, detectedOrigin: detect(ip) }),
        "ABC123",
        "LOCAL",
      );
    expect(invite("192.168.1.10")).toBe(
      "http://192.168.1.10:8088/#/join/ABC123",
    );
    expect(invite("10.20.0.5")).toBe("http://10.20.0.5:8088/#/join/ABC123");
  });

  it.each([
    ["http://127.0.0.1:9001", "10.0.0.1", "http://10.0.0.1:9001"],
    ["https://[::1]:8443", "172.16.0.1", "https://172.16.0.1:8443"],
    ["https://localhost", "172.31.255.254", "https://172.31.255.254"],
    ["http://localhost:80", "192.168.255.254", "http://192.168.255.254"],
  ])("conserva el protocolo y puerto de %s", (origin, ip, result) => {
    expect(detect(ip, now, origin)).toBe(result);
  });

  it("limita el desfase del reloj local a veinte segundos en ambas direcciones", () => {
    for (const sign of [-1, 1]) {
      expect(detect("10.2.3.4", now + sign * 20_000)).toBe(
        "http://10.2.3.4:8088",
      );
      expect(detect("10.2.3.4", now + sign * 20_001)).toBeNull();
    }
  });

  it("exige un origen HTTP local sin credenciales, ruta ni datos de sesión", () => {
    for (const origin of [
      "no es una URL",
      "ftp://localhost:8088",
      "http://viajero@localhost:8088",
      "http://127.0.0.1:8088/archivo",
      "http://localhost:8088/?mesa=1",
      "http://[::1]:8088/#/session",
      "http://localhost.example",
    ])
      expect(detect("10.1.2.3", now, origin), origin).toBeNull();
  });

  it("evita publicar un QR con direcciones de loopback o sin interfaz", () => {
    for (const host of [
      "localhost",
      "mesa.localhost",
      "127.0.0.2",
      "0.0.0.0",
      "[::]",
      "[::1]",
    ])
      expect(
        invitationUrl("http://" + host + ":8088", "ABC123", "LOCAL"),
        host,
      ).toBeNull();
  });

  it("descarta datos incompletos o de tipo incorrecto", () => {
    for (const data of [
      null,
      undefined,
      1,
      [],
      "10.2.3.4",
      {},
      { ip: "10.2.3.4" },
      { updatedAt: now },
      { ip: 10, updatedAt: now },
      ...[String(now), NaN, Infinity, null].map((updatedAt) => ({
        ip: "10.2.3.4",
        updatedAt,
      })),
    ]) {
      expect(detectedInvitationOrigin(data, loopback, now)).toBeNull();
    }
  });

  it("solo admite IPv4 privadas RFC1918 en notación decimal canónica", () => {
    for (const ip of [
      "",
      "0.0.0.0",
      "127.0.0.1",
      "169.254.1.7",
      "100.64.0.1",
      "172.15.255.254",
      "172.32.0.1",
      "192.167.255.254",
      "192.169.0.1",
      "203.0.113.1",
      "::1",
      "10.1",
      "10.0.0.256",
      "10.00.0.5",
      "010.0.0.5",
      "0x0a.0.0.1",
      "10.0.0.5 ",
      " 10.0.0.5",
      "10.0.0.5:8888",
      "10.0.0.5.example",
      "10.0.0.5/#/join",
      "http://10.0.0.5",
      "10.0.0.5@host.example",
    ])
      expect(detect(ip), ip).toBeNull();
  });

  it("prefiere el origen navegable de la mesa, incluso en una red distinta a la detectada", () => {
    for (const currentOrigin of [
      "http://172.20.1.5:8088",
      "https://mesa.example",
    ]) {
      expect(detect("10.2.3.4", now, currentOrigin)).toBeNull();
      expect(
        chooseInvitationOrigin({
          ...local,
          currentOrigin,
          detectedOrigin: detect("10.2.3.4"),
        }),
      ).toBe(currentOrigin);
    }
  });

  it("ante un dato vencido o inválido usa la configuración, y nunca recupera una LAN antigua", () => {
    for (const detectedOrigin of [
      undefined,
      detect("10.2.3.4", now - 20_001),
      "http://127.0.0.1:8088",
      "https://mesa.example",
      "http://10.2.3.4/path",
    ]) {
      expect(chooseInvitationOrigin({ ...local, detectedOrigin })).toBe(
        configuredOrigin,
      );
      expect(
        chooseInvitationOrigin({
          ...local,
          detectedOrigin,
          configuredOrigin: undefined,
        }),
      ).toBe("");
    }
    expect(
      chooseInvitationOrigin({ ...local, configuredOrigin: loopback }),
    ).toBe("");
  });

  it("en línea conserva el túnel elegido y jamás usa la dirección detectada", () => {
    const online = {
      mode: "ONLINE",
      currentOrigin: loopback,
      detectedOrigin: "https://detectado.example",
    } as const;
    expect(chooseInvitationOrigin(online)).toBe("");
    expect(
      chooseInvitationOrigin({
        ...online,
        configuredOrigin: "https://mesa.example",
      }),
    ).toBe("https://mesa.example");
    expect(
      chooseInvitationOrigin({
        ...online,
        configuredOrigin: "https://mesa.example",
        savedOrigin: "https://elegido.example",
      }),
    ).toBe("https://elegido.example");
  });
});
