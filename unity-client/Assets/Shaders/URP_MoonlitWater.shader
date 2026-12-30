Shader "InkDestiny/URP/MoonlitWater"
{
    Properties
    {
        _DeepColor ("Deep Water Color", Color) = (0.04, 0.09, 0.17, 1)
        _ShallowColor ("Shallow Rim Color", Color) = (0.09, 0.21, 0.30, 1)
        _MoonShimmerColor ("Moon Shimmer Color", Color) = (0.88, 0.92, 1.0, 1)
        _WaveSpeed ("Wave Speed", Range(0.1, 3.0)) = 0.85
        _WaveHeight ("Wave Height", Range(0.0, 0.2)) = 0.055
        _ShimmerPower ("Shimmer Power", Range(4, 64)) = 28
    }

    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }

        Pass
        {
            Name "ForwardLit"
            Tags { "LightMode"="UniversalForward" }

            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            CBUFFER_START(UnityPerMaterial)
                half4 _DeepColor;
                half4 _ShallowColor;
                half4 _MoonShimmerColor;
                float _WaveSpeed;
                float _WaveHeight;
                float _ShimmerPower;
            CBUFFER_END

            struct Attributes
            {
                float4 positionOS : POSITION;
                float3 normalOS : NORMAL;
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float3 positionWS : TEXCOORD0;
                float3 normalWS : TEXCOORD1;
            };

            Varyings vert(Attributes IN)
            {
                Varyings OUT;
                float3 posWS = TransformObjectToWorld(IN.positionOS.xyz);
                float t = _Time.y * _WaveSpeed;
                float wave1 = sin(posWS.x * 0.45 + t * 1.4) * cos(posWS.z * 0.38 + t * 1.1);
                float wave2 = sin((posWS.x + posWS.z) * 0.8 - t * 1.9) * 0.35;
                posWS.y += (wave1 + wave2) * _WaveHeight;

                float dx = cos(posWS.x * 0.45 + t * 1.4) * 0.45 * _WaveHeight;
                float dz = -sin(posWS.z * 0.38 + t * 1.1) * 0.38 * _WaveHeight;
                OUT.normalWS = normalize(float3(-dx, 1.0, -dz));
                OUT.positionWS = posWS;
                OUT.positionCS = TransformWorldToHClip(posWS);
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                float3 viewDir = normalize(_WorldSpaceCameraPos - IN.positionWS);
                float3 normal = normalize(IN.normalWS);

                // Subtle dual-frequency normal ripple
                float t = _Time.y * _WaveSpeed;
                float ripple = sin(IN.positionWS.x * 2.4 + t * 2.0) * cos(IN.positionWS.z * 2.1 - t * 1.6);
                normal = normalize(normal + float3(ripple * 0.06, 0, ripple * 0.06));

                // Fresnel moonlight reflection
                float fresnel = pow(1.0 - saturate(dot(normal, viewDir)), 3.2);
                float3 moonDir = normalize(float3(-0.38, 0.42, -0.82));
                float3 halfVec = normalize(moonDir + viewDir);
                float spec = pow(saturate(dot(normal, halfVec)), _ShimmerPower);

                half3 col = lerp(_DeepColor.rgb, _ShallowColor.rgb, fresnel * 0.72);
                col += _MoonShimmerColor.rgb * (spec * 0.85 + fresnel * 0.16);
                return half4(col, 1.0);
            }
            ENDHLSL
        }
    }
}
