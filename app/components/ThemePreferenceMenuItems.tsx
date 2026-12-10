import type { ReactNode } from "react";
import { DesktopIcon, MoonIcon, SunIcon } from "@phosphor-icons/react";
import { Seg } from "~/components/optic";
import { type ThemePreference, useThemePreference } from "~/lib/theme";

const THEME_OPTIONS: {
	value: ThemePreference;
	label: string;
	icon: ReactNode;
}[] = [
	{ value: "system", label: "System", icon: <DesktopIcon /> },
	{ value: "light", label: "Light", icon: <SunIcon /> },
	{ value: "dark", label: "Dark", icon: <MoonIcon /> },
];

/** System / Light / Dark segmented radio for the account menu, as OpenSEO's. */
export function ThemePreferenceRadio() {
	const { themePreference, setThemePreference } = useThemePreference();

	return (
		<Seg
			size="sm"
			label="Theme"
			value={themePreference}
			onChange={setThemePreference}
			options={THEME_OPTIONS.map(({ value, label, icon }) => ({
				value,
				label: (
					<span title={label} className="flex items-center [&_svg]:size-4">
						{icon}
						<span className="sr-only">{label}</span>
					</span>
				),
			}))}
		/>
	);
}
