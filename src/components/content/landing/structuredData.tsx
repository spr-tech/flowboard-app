import { JsonLd } from "@/components/ui/jsonLd/jsonLd";
import { siteUrl } from "@/server/lib/siteUrl";
import { SITE_DESCRIPTION, SITE_NAME } from "@/utilities/constants/site";

/** schema.org description of Flowboard, so search engines can show it as a free web app. */
export const softwareApplication = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE_NAME,
  description: SITE_DESCRIPTION,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  offers: { "@type": "Offer", price: "0", priceCurrency: "GBP" },
};

/** The site itself, so Google shows "Flowboard" as the site name in results instead of the address. */
export const webSite = () => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  url: `${siteUrl()}/`,
});

/** The landing page's structured data: the web app and the site. */
export function StructuredData() {
  return (
    <>
      <JsonLd data={softwareApplication} />
      <JsonLd data={webSite()} />
    </>
  );
}
