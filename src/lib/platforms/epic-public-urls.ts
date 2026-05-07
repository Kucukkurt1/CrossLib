import { EPIC_CLIENT_ID } from "./epic-launcher-constants";

/**
 * Girişten sonra ekranda **JSON** dönen adres — `authorizationCode` burada.
 * Epic bu uç noktayı **launcher** OAuth istemcisiyle (`34a02cf8…`) destekler; kendi EOS
 * `EPIC_OAUTH_CLIENT_ID` değerinizle değiştirmeyin — `client_not_authorized` alırsınız.
 * Token değişimi (yapıştırılan kod) sunucuda launcher kimlikleriyle yapılır.
 */
export function getEpicJsonResponseLoginUrl(): string {
  const u = new URL("https://www.epicgames.com/id/api/redirect");
  u.searchParams.set("clientId", EPIC_CLIENT_ID);
  u.searchParams.set("responseType", "code");
  return u.toString();
}
