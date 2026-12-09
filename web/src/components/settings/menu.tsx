import type { Feature } from "@/lib/plans/features";
import type { Permission } from "@/lib/auth/permissions";
import { TERM } from "@/lib/copy/terms";
import { Building2, FileText, Users, MessageSquare, Calendar, Globe, ClipboardCheck, Tags, Upload, KeyRound, Share2, CreditCard, Hash, Network, Warehouse, FileSignature } from "lucide-react";

/**
 * Who may open each settings page: the same check the page makes. Price
 * matrices are for whoever maintains products, the team for whoever manages
 * users, and the rest for whoever manages settings. The menu lists only what
 * this person can open, so it never leads to "This needs permission".
 */
export const SETTINGS_NEEDS: Record<string, Permission> = { pricing: "products:write", users: "users:manage" };
export const settingsNeeds = (href: string): Permission => SETTINGS_NEEDS[href] ?? "settings:manage";

export const sidebarNavItems: { title: string; href: string; icon: React.ReactNode; feature?: Feature }[] = [
    {
        title: "Company profile",
        href: "company",
        icon: <Building2 className="w-4 h-4 mr-2" />,
    },
    {
        title: "Tax and terms",
        href: "tax",
        icon: <FileText className="w-4 h-4 mr-2" />,
    },
    {
        title: "Document numbers",
        href: "numbering",
        icon: <Hash className="w-4 h-4 mr-2" />,
    },
    {
        title: "Bookings",
        href: "booking",
        icon: <Calendar className="w-4 h-4 mr-2" />,
    },
    {
        title: "Messages and templates",
        href: "messaging",
        icon: <MessageSquare className="w-4 h-4 mr-2" />,
    },
    {
        title: "Price matrices",
        href: "pricing",
        feature: "stock" as Feature,
        icon: <Tags className="w-4 h-4 mr-2" />,
    },
    {
        title: "Inspection templates",
        href: "inspections",
        feature: "inspections" as Feature,
        icon: <ClipboardCheck className="w-4 h-4 mr-2" />,
    },
    {
        title: "Customer portal",
        href: "portal",
        icon: <Globe className="w-4 h-4 mr-2" />,
    },
    {
        title: "Organisation",
        href: "organisation",
        feature: "requisitions" as Feature,
        icon: <Network className="w-4 h-4 mr-2" />,
    },
    {
        title: "Workshops and bays",
        href: "workshops",
        feature: "requisitions" as Feature,
        icon: <Warehouse className="w-4 h-4 mr-2" />,
    },
    {
        title: "Requisition rules",
        href: "requisitions",
        feature: "requisitions" as Feature,
        icon: <FileSignature className="w-4 h-4 mr-2" />,
    },
    {
        title: TERM.accountingIntegration,
        href: "handoff",
        feature: "handoff" as Feature,
        icon: <Share2 className="w-4 h-4 mr-2" />,
    },
    {
        title: "Import",
        href: "import",
        icon: <Upload className="w-4 h-4 mr-2" />,
    },
    {
        title: "API keys",
        href: "api",
        feature: "api" as Feature,
        icon: <KeyRound className="w-4 h-4 mr-2" />,
    },
    {
        title: "Team",
        href: "users",
        icon: <Users className="w-4 h-4 mr-2" />,
    },
    {
        title: "Billing",
        href: "billing",
        icon: <CreditCard className="w-4 h-4 mr-2" />,
    },
];
