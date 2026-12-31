import React from 'react';
import visualizerSettings from 'services/visualizer/visualizerSettings';

export interface TransparencySettingsProps {
    providerId: 'ampshader' | 'butterchurn';
}

export default function TransparencySettings({providerId}: TransparencySettingsProps) {
    const transparency = `${providerId}Transparency` as 'ampshaderTransparency';

    return (
        <fieldset className="transparency-settings">
            <legend>Options</legend>
            <p>
                <input
                    id={`${providerId}-transparency`}
                    type="checkbox"
                    defaultChecked={visualizerSettings[transparency]}
                    onChange={(e) => (visualizerSettings[transparency] = e.target.checked)}
                />
                <label htmlFor={`${providerId}-transparency`}>
                    Use transparency for light themes
                </label>
            </p>
        </fieldset>
    );
}
