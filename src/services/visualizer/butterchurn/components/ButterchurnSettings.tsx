import React from 'react';
import TransitionSettings from 'services/visualizer/components/Settings/TransitionSettings';
import TransparencySettings from 'services/visualizer/components/Settings/TransparencySettings';

export default function ButterchurnSettings() {
    return (
        <div className="butterchurn-settings">
            <TransitionSettings providerId="butterchurn" />
            <TransparencySettings providerId="butterchurn" />
        </div>
    );
}
