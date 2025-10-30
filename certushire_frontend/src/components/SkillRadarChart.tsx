// file: certushire_frontend/src/components/SkillRadarChart.tsx

import {
  ResponsiveContainer, RadarChart, PolarGrid,
  PolarAngleAxis, Radar, Legend
} from 'recharts';

interface RadarData {
  category: string;
  score: number;
}

interface Props {
  data: RadarData[];
}

export function SkillRadarChart({ data }: Props) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <RadarChart cx="50%" cy="50%" outerRadius="80%" data={data}>
        <PolarGrid />
        <PolarAngleAxis dataKey="category" />
        {/* We hide the radius axis numbers for a cleaner look */}
        {/* <PolarRadiusAxis angle={30} domain={[0, 100]} /> */}
        <Radar 
          name="Interview Score" 
          dataKey="score" 
          stroke="#00aaff" 
          fill="#00aaff" 
          fillOpacity={0.6} 
        />
        <Legend />
      </RadarChart>
    </ResponsiveContainer>
  );
}