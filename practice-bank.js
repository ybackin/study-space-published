// 题号永久固定。第一个选项为正确答案，展示时打乱。
export const questions = [
  {"id":"ex1","subject":"数学","chapter":"微积分","title":"求这个定积分的值","formula":"\\int_0^1 x^2\\,dx","options":["\\frac13","\\frac12","1","3"],"explanation":"先求原函数 x³/3，再代入上下限。上限得到 1/3，下限得到 0。"},
  {"id":"ex2","subject":"数学","chapter":"微积分","title":"求导数","formula":"\\frac{d}{dx}\\sin(2x)","options":["2\\cos(2x)","\\cos(2x)","-2\\cos(2x)","2\\sin(2x)"],"explanation":"外层正弦的导数是余弦，再乘以内层 2x 的导数 2。"},
  {"id":"ex3","subject":"数学","chapter":"微积分","title":"求极限","formula":"\\lim_{x\\to 0}\\frac{\\sin(3x)}{x}","options":["3","0","1","\\frac13"],"explanation":"把分子和分母配成 sin(3x)/(3x)，再乘以 3。前一项趋于 1。"},
  {"id":"ex4","subject":"数学","chapter":"微积分","title":"求这个反常积分的值","formula":"\\int_0^\\infty e^{-2x}\\,dx","options":["\\frac12","2","1","\\infty"],"explanation":"原函数为 −e⁻²ˣ/2。在正无穷处趋于 0，在 0 处为 −1/2，两者相减得到 1/2。"},
  {"id":"ex5","subject":"数学","chapter":"线性代数","title":"计算行列式","formula":"\\begin{vmatrix}2&3\\\\1&4\\end{vmatrix}","options":["5","11","-5","8"],"explanation":"主对角线乘积减去另一条对角线乘积，即 2×4 − 3×1 = 5。"},
  {"id":"ex6","subject":"数学","chapter":"线性代数","title":"求两个向量的点积","formula":"(1,2,3)\\cdot(2,0,-1)","options":["-1","1","5","0"],"explanation":"对应分量相乘再相加，得到 1×2 + 2×0 + 3×(−1) = −1。"},
  {"id":"ex7","subject":"数学","chapter":"线性代数","title":"这个矩阵的两个特征值是什么？","formula":"\\begin{pmatrix}2&1\\\\0&5\\end{pmatrix}","options":["2,\\ 5","1,\\ 5","0,\\ 2","3,\\ 4"],"explanation":"上三角矩阵的特征值就是主对角线上的元素。这里是 2 和 5。"},
  {"id":"ex8","subject":"数学","chapter":"线性代数","title":"求矩阵的秩","formula":"\\begin{pmatrix}1&2\\\\2&4\\end{pmatrix}","options":["1","0","2","4"],"explanation":"第二行是第一行的 2 倍，只有一行独立的非零行，所以秩为 1。"},
  {"id":"ex9","subject":"数学","chapter":"微分方程","title":"求满足初值的解","formula":"y'=2y,\\quad y(0)=3","options":["3e^{2x}","2e^{3x}","3e^{-2x}","e^{2x}+2"],"explanation":"通解是 y = Ce²ˣ。代入 x = 0 得 C = 3。"},
  {"id":"ex10","subject":"数学","chapter":"微分方程","title":"下列哪一项是通解？","formula":"y''-3y'+2y=0","options":["C_1e^x+C_2e^{2x}","C_1e^{-x}+C_2e^{-2x}","C_1+C_2x","C_1\\cos x+C_2\\sin x"],"explanation":"特征方程为 (r−1)(r−2) = 0。两个根分别是 1 和 2，各对应一个指数项。"},
  {"id":"ex11","subject":"数学","chapter":"微分方程","title":"重根对应哪一个通解？","formula":"y''-2y'+y=0","options":["(C_1+C_2x)e^x","C_1e^x+C_2e^{2x}","C_1+C_2e^x","(C_1+C_2x)e^{-x}"],"explanation":"特征方程为 (r−1)² = 0。根 1 出现两次，所以第二个独立解要多乘一个 x。"},
  {"id":"ex12","subject":"数学","chapter":"微分方程","title":"求满足初值的解","formula":"y''+4y=0,\\ y(0)=1,\\ y'(0)=0","options":["\\cos(2x)","\\sin(2x)","\\cos(4x)","e^{-2x}"],"explanation":"角频率为 2。初值 y(0) = 1 确定余弦项系数为 1，初始导数为 0 排除了正弦项。"}
];
