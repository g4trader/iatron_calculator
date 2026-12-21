import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/"],
      disallow: ["/api/", "/admin", "/dashboard", "/profile", "/billing", "/checkout", "/organization", "/minha-pediatron/conta", "/mentory/admin", "/mentory/aprender", "/mentory/modulos", "/mentory/materiais", "/mentory/onboarding", "/mentory/bonus", "/mentory/conta", "/mentory/ajuda", "/mentory/comunidade", "/mentory/comercial"]
    },
    sitemap: "https://www.pediatron.com.br/sitemap.xml",
    host: "https://www.pediatron.com.br"
  };
}
