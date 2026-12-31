// https://www.shadertoy.com/view/XdGfD3
//#define ANTIALIASING 1

struct Material
{
    // no diffuse lighting in this scene!
    vec2 fresnel;
    vec4 emit; // emissive colour - w = 0 => tint applied to visualiser, w = 1 => const colour
    vec3 uvScale; // for triplanar mapping of visualiser - RELATIVE TO OBJECT SCALE!
    vec3 uvOffset; // from centre of object
};

struct Sphere
{
    vec3 centre;
    float radius; // use -ve to do inverted
    Material material;
};

struct Cuboid // axis aligned
{
    vec3 centre;
    vec3 halfDims; // use -ve to do inverted
    Material material;
};
    
    
#define Schlick(ior) ((ior-1.)*(ior-1.))/((ior+1.)*(ior+1.))
    
Sphere spheres[] = Sphere[](
     Sphere(
		vec3(-.5,-1,0), .5,
        Material( vec2(.7,1), vec4(0), vec3(0), vec3(0) )
	)
    ,Sphere(
		vec3(1,-1.2,1), .3,
        Material( vec2(Schlick(1.2),1), vec4(1,1,1,0), vec3(-.7,1,-.7), vec3(0) )
	)
    ,Sphere(
        vec3(-3,-1,3), .5,
        Material( vec2(.7,1), vec4(0), vec3(0), vec3(0) )
	)
    ,Sphere(
        vec3(3,-1,3), .5,
        Material( vec2(Schlick(1.2),1), vec4(vec3(.5),0), vec3(.01,.01,.0), vec3(.6,-.4,0) )
     )
    ,Sphere(
        vec3(1,-1.1,3.1), .4,
        Material( vec2(Schlick(1.2),1), vec4(vec3(.5),0), vec3(.01,.01,.0), vec3(.2,-.4,0) )
     )
    ,Sphere(
        vec3(-1,-1.2,3.2), .3,
        Material( vec2(Schlick(1.2),1), vec4(vec3(.5),0), vec3(.01,.01,.0), vec3(-.2,-.4,0) )
     )
);

Cuboid cuboids[] = Cuboid[](
     Cuboid(
		// simple screen showing the visualiser
        vec3(0,1,4), vec3(4,2.5,.1),
        Material( vec2(0), vec4(1,1,1,0), vec3(1,2.5/4.,0), vec3(0) )
     )
    ,Cuboid(
		// second screen showing the visualiser
        vec3(4,1,3), vec3(.1,2.5,.5),
        Material( vec2(0), vec4(1,1,1,0), vec3(0,2.5/4.,1./8.), vec3(0,0,3.5/4.) )
     )
    ,Cuboid(
        // inverted cube for the room
        vec3(0,1,0), -vec3(4,2.5,4),
        Material( vec2(Schlick(1.33),1), vec4(0), vec3(0), vec3(0) )
     )
    ,Cuboid(
        // no reflections on the back wall
        vec3(0,1,-4), -vec3(4,2.5,.01),
        Material( vec2(0), vec4(vec3(.05),1), vec3(0), vec3(0) )
     )
    
    // overhead lights
    ,Cuboid(
        vec3(-3,3.5,0), vec3(.1,.1,3),
        Material( vec2(0), vec4(1), vec3(0), vec3(0) )
     )
    ,Cuboid(
        vec3(-1,3.5,0), vec3(.1,.1,3),
        Material( vec2(0), vec4(1), vec3(0), vec3(0) )
     )
    ,Cuboid(
        vec3(1,3.5,0), vec3(.1,.1,3),
        Material( vec2(0), vec4(1), vec3(0), vec3(0) )
     )
    ,Cuboid(
        vec3(3,3.5,0), vec3(.1,.1,3),
        Material( vec2(0), vec4(1), vec3(0), vec3(0) )
     )
    
    // light boxes
    ,Cuboid(
        vec3(1,0,-4), vec3(.3,1.5,.1),
        Material( vec2(0), vec4(1), vec3(0), vec3(0) )
     )
    ,Cuboid(
        vec3(-2,-.5,-4), vec3(.5,1,.1),
        Material( vec2(0), vec4(1), vec3(0), vec3(0) )
     )
    /*,Cuboid(
        vec3(0,1,0), vec3(.5),
        Material( vec2(Schlick(1.33),1), vec4(0), vec3(0), vec3(0) )
     )*/
    ,Cuboid(
        vec3(3,-1.25,3), vec3(.333,.25,.333),
        Material( vec2(Schlick(1.2),1), vec4(.3,.3,.3,0), vec3(.01,.01,.0), vec3(.6,-.4,0) )
     )
    ,Cuboid(
        vec3(1,-1.3,3.1), vec3(.267,.2,.267),
        Material( vec2(Schlick(1.2),1), vec4(.3,.3,.3,0), vec3(.01,.01,.0), vec3(.2,-.4,0) )
     )
    ,Cuboid(
        vec3(-1,-1.35,3.2), vec3(.2,.15,.2),
        Material( vec2(Schlick(1.2),1), vec4(.3,.3,.3,0), vec3(.01,.01,.0), vec3(-.2,-.4,0) )
     )
);

struct Intersection
{
    float dist;
    vec3 pos;
    vec3 normal;
    vec3 uvw; // normalized coordinates relative to the object
    Material material;
};
    
const Intersection noIntersection = Intersection(1e30,vec3(0),vec3(0),vec3(0),Material(vec2(0),vec4(0),vec3(0),vec3(0)));

Intersection TraceSpheres( vec3 rayStart, vec3 rayDirection )
{
    Intersection intersection = noIntersection;

    for ( int i=0; i < spheres.length(); i++ )
    {
        vec3 centre = spheres[i].centre; // do everything relative to ray source
        vec3 pc = centre - rayStart;
        float radius = spheres[i].radius;
        float rad2 = radius*radius;
        
        float hyp2 = dot(pc,pc);
        float adj = dot(pc,rayDirection); // closest point on ray to sphere centre
        float opp2 = hyp2-adj*adj;
        
		if ( opp2 < rad2 )
        {
			float t = adj - sqrt( rad2 - opp2 );
            
            if ( t < intersection.dist && t > 0. )
            {
                intersection.dist = t;
                intersection.pos = rayStart + t*rayDirection;
                intersection.normal = normalize(intersection.pos - centre);
                intersection.material = spheres[i].material;
                intersection.uvw = (intersection.pos - centre)/radius;
            }
        }
    }
    
    return intersection;
}

Intersection TraceCuboids( vec3 rayStart, vec3 rayDirection )
{
    vec3 ir = 1./rayDirection;
    vec3 ur = abs(ir);

    // avoid division by zero
    ur = max(ur,.000001);
    ir = (step(0.,ir)*2.-1.)*ur;

    vec3 cr = rayStart*ir;

    Intersection intersection = noIntersection;
    for ( int i=0; i < cuboids.length(); i++ )
    {
        vec3 centre = cuboids[i].centre;
        vec3 halfDims = cuboids[i].halfDims;

//dammit how do I make it work with inverted cuboid? it nearly does!
        bool flip = ( halfDims.x < 0. );
        halfDims = abs(halfDims);
        
        vec3 p = centre*ir - cr;
        vec3 frontv = -halfDims*ur + p;
        float front = max(max(frontv.x,frontv.y),frontv.z);
        vec3 backv = halfDims*ur + p;
        float back = min(min(backv.x,backv.y),backv.z);
        if ( front > back ) continue;
        if ( flip )
        {
			// for inverted ones need to swap front and back
            float temp = front;
            front = back;
            back = temp;
            frontv = backv; // for normals
        }
        if ( front < 0. ) continue; // back face culling => don't care if ray starts inside box

        if ( front < intersection.dist )
        {
            intersection.dist = front;
            intersection.pos = rayStart + front*rayDirection;
            intersection.normal = step(0.,-abs(vec3(front)-frontv)); // detect which component(s) of frontv == front - exact edges will get (1,1,0)
            intersection.normal *= -sign(rayDirection);
            intersection.material = cuboids[i].material;
            intersection.uvw = (intersection.pos - centre)/halfDims;
        }
    }
    
    return intersection;
}

Intersection Trace( vec3 p, vec3 r )
{
    Intersection sphere = TraceSpheres(p,r);
    
    Intersection box = TraceCuboids(p,r);

    if ( box.dist < sphere.dist )
        return box;
    else
        return sphere;
}


// uv in range [-1,1]
vec3 Vis( vec2 uv )
{
    float aa = iTime*.1;//1.618*6.283*floor(iTime);
    uv = uv*cos(aa)+uv.yx*vec2(-1,1)*sin(aa);
    uv.x = abs(fract(uv.x*.5)*2.-1.);
	uv.y = abs(uv.y/1.);

    return texture(iChannel3,uv).rgb;
}


void mainImage2( out vec4 fragColour, in vec2 fragCoord )
{
    fragColour = vec4(0);
    
    vec3 ray = vec3((fragCoord*2.-iResolution.xy)/iResolution.y,2.);
    vec3 pos = vec3(0,0,-1.5)+sin(iTime*vec3(.2,.3,.5));
    
    vec2 a = sin(iTime*vec2(.11,.17))*.3;
    a.y += .3;
    ray.yz = ray.yz*cos(a.y) + sin(a.y)*vec2(-1,1)*ray.zy;
    ray.zx = ray.zx*cos(a.x) + sin(a.x)*vec2(-1,1)*ray.xz;
    
    ray = normalize(ray);
    
    float modulation = 1.;
	for ( int bounce = 0; bounce < 3; bounce++ )
    {
        Intersection i = Trace( pos, ray );

        // map uv to the vis texture
        vec3 uvw = i.uvw;
        uvw *= i.material.uvScale;
        uvw += i.material.uvOffset;
        //vec2 uv = uvw.xy; // todo: triplanar mapping actually...\/
        vec2 uv = vec2( uvw.x + uvw.z, uvw.y ); // scale and offset can make this work
        
        float fresnel = pow( 1. + dot(ray,i.normal), 5. );
		fresnel = mix( i.material.fresnel.x, i.material.fresnel.y, fresnel );

        fragColour.rgb += modulation * i.material.emit.rgb * mix( Vis(uv), vec3(1), i.material.emit.a );

// debug normals
//fragColour.rgb = .5+.5*i.normal; modulation = 0.;
        
        modulation *= fresnel;
        if ( modulation < .001 ) break;
        pos = i.pos;
        ray = reflect(ray,i.normal);
    }
    
    
    // todo: fire reflection ray
    
    
//	fragColour.rgb = Vis((fragCoord*2.-iResolution.xy)/iResolution.x);
    
    fragColour.a = 1.;
}


void mainImage( out vec4 fragColour, in vec2 fragCoord )
{
#ifdef ANTIALIASING
        // gosh the compiler really doesn't like this
        vec4 tap;
        fragColour = vec4(0);
    	mainImage2( tap, fragCoord + vec2(-3,1)/8. );
        fragColour += tap;
    	mainImage2( tap, fragCoord + vec2(1,3)/8. );
        fragColour += tap;
    	mainImage2( tap, fragCoord + vec2(3,-1)/8. );
        fragColour += tap;
    	mainImage2( tap, fragCoord + vec2(-1,-3)/8. );
        fragColour += tap;
        
        fragColour /= fragColour.a;
#else
        // disable AA
    	mainImage2( fragColour, fragCoord );
#endif
    
    // gamma correct (convert linear colour values back to monitor-gamma space)
    fragColour.rgb = pow( fragColour.rgb, vec3(1./2.2) );
}
