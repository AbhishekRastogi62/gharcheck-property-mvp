export const nationalReraUrl = "https://rera.mohua.gov.in/";
export const reraDirectoryUrl = "https://www.mohua.gov.in/documents/acts-and-policies/rera-YDM4EzMtQWa";
export const statePortals: Record<string, string> = {
  "Andaman and Nicobar Islands": "https://rera.tn.gov.in/registered-andaman-projects",
  "Dadra and Nagar Haveli and Daman and Diu": "https://maharera.maharashtra.gov.in/",
  Jharkhand: "https://jharera.jharkhand.gov.in/",
  "Madhya Pradesh": "https://www.rera.mp.gov.in/",
  Odisha: "https://rera.odisha.gov.in/home",
  Puducherry: "https://prera.py.gov.in/reraApp/",
  Punjab: "https://rera.punjab.gov.in/",
  Telangana: "https://rerait.telangana.gov.in/SearchList/Search",
  Tripura: "https://rera.tripura.gov.in/",
  "Andhra Pradesh": "https://www.rera.ap.gov.in/",
  Assam: "https://rera.assam.gov.in/",
  Bihar: "https://rera.bihar.gov.in/",
  Chhattisgarh: "https://rera.cgstate.gov.in/",
  Delhi: "https://www.rera.delhi.gov.in/",
  Goa: "https://rera.goa.gov.in/reraApp/",
  Gujarat: "https://gujrera.gujarat.gov.in/",
  Haryana: "https://haryanarera.gov.in/",
  "Himachal Pradesh": "https://hprera.nic.in/",
  Karnataka: "https://rera.karnataka.gov.in/viewAllProjects",
  Kerala: "https://rera.kerala.gov.in/",
  Maharashtra: "https://maharera.maharashtra.gov.in/",
  Rajasthan: "https://rera.rajasthan.gov.in/",
  "Tamil Nadu": "https://rera.tn.gov.in/",
  "Uttar Pradesh": "https://up-rera.in/View_projects.aspx",
  "West Bengal": "https://rera.wb.gov.in/",
};

export function officialSources(state: string) {
  return {
    national: {
      name: "National RERA portal · Ministry of Housing and Urban Affairs",
      url: nationalReraUrl,
    },
    state: {
      name: Object.hasOwn(statePortals, state) ? `${state} RERA` : "MoHUA authority directory",
      url: Object.hasOwn(statePortals, state) ? statePortals[state] : reraDirectoryUrl,
    },
    directory: { name: "Official state/UT RERA directory · MoHUA", url: reraDirectoryUrl },
    note: "These are official entry points. Project details open on the authority website; GharCheck does not claim an online match until the buyer compares the record there.",
  };
}
