// https://www.shadertoy.com/view/4tKBRm
// Phoenix - @P_Malin
// https://www.shadertoy.com/view/4tKBRm
// An audio channel thing
// Just random messing with feedback. Warning, this might make you fall over.

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    vec2 vUV = fragCoord / iResolution.xy;
    
    fragColor = vec4(0.0);

    fragColor += textureLod( iChannel0, vUV, 0.0 ) * 1.0;    
    fragColor += textureLod( iChannel0, vUV, 2.0 ) * 0.5;    
    fragColor += textureLod( iChannel0, vUV, 4.0 ) * 0.25;    
    fragColor += textureLod( iChannel0, vUV, 5.0 ) * 0.125;    
    
    fragColor.rgb = ( 1.0 - exp2( fragColor.rgb * -1000.0) );    
}


float SphereIntersect( vec3 vSphereOrigin, float fSphereRadius, vec3 vRayOrigin, vec3 vRayDir )
{
	vec3 vToOrigin = vSphereOrigin - vRayOrigin;
	float fProjection = dot(vToOrigin, vRayDir);
	vec3 vClosest = vRayOrigin + vRayDir * fProjection;
	
	vec3 vClosestToOrigin = vClosest - vSphereOrigin;
	float fClosestDist2 = dot(vClosestToOrigin, vClosestToOrigin);

	float fSphereRadius2 = fSphereRadius * fSphereRadius;
	
	if(fClosestDist2 < fSphereRadius2)
	{
		float fHCL = sqrt(fSphereRadius2 - fClosestDist2);
	
		float t = fProjection + fHCL;
		
        return t;
	}
    
    return -1.0;
}


void mainVR( out vec4 vFragColor, in vec2 vFragCoord, in vec3 fragRayOri, in vec3 fragRayDir )
{
	float fSphereT = SphereIntersect( vec3(0,0,0.0), 4.0, fragRayOri, fragRayDir );
	vec3 vHit = fragRayOri + fragRayDir * fSphereT;  
    
    vHit *= 0.5;
    
    vec2 vUV = vHit.xy * 0.5 + 0.5;
        
    //vUV = clamp( vUV, vec2(0), vec2(1));
    
    mainImage( vFragColor, vUV * iResolution.xy );
}