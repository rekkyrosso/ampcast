import React from 'react';
import TransitionSettings from 'services/visualizer/components/Settings/TransitionSettings';
import TransparencySettings from 'services/visualizer/components/Settings/TransparencySettings';

export default function AmpshaderSettings() {
    return (
        <div className="ampshader-settings">
            <TransitionSettings providerId="ampshader" />
            <TransparencySettings providerId="ampshader" />
        </div>
    );
}
