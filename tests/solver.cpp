#include <bits/stdc++.h>
using namespace std;typedef unsigned long long u;
int main(){string mode;int K,T;while(cin>>mode>>K>>T){string s;getline(cin,s);vector<string>m;string nm;getline(cin,nm);while(getline(cin,s)&&s!="--")m.push_back(s);
 vector<char>c;vector<array<int,2>>xy;map<array<int,2>,int>id;int st=0,note=-1;for(int y=0;y<(int)m.size();y++)for(int x=0;x<(int)m[y].size();x++)if(m[y][x]!=' '){id[{x,y}]=c.size();xy.push_back({x,y});c.push_back(m[y][x]);if(m[y][x]=='S')st=c.size()-1;if(m[y][x]=='n')note=c.size()-1;}
 int n=c.size();u bells=0;for(int i=0;i<n;i++)if(c[i]=='*')bells|=1ull<<i;vector<vector<int>>nb(n);
 for(int i=0;i<n;i++){nb[i].push_back(i);int d[4][2]={{1,0},{-1,0},{0,1},{0,-1}};string a="><v^";for(int k=0;k<4;k++){if(a.find(c[i])!=string::npos&&c[i]!=a[k])continue;auto it=id.find({xy[i][0]+d[k][0],xy[i][1]+d[k][1]});if(it==id.end())continue;char q=c[it->second];if((q=='>'&&k==1)||(q=='<'&&k==0)||(q=='v'&&k==3)||(q=='^'&&k==2))continue;nb[i].push_back(it->second);}}
 for(int k=1;k<=K;k++){for(int wn=0;wn<2;wn++){if(wn&&note<0)continue;
  vector<int>s0(k,st);auto enc=[&](vector<int>p,int e,int o){sort(p.begin(),p.end());u r=e*2+o;for(int v:p)r=r*64+v;return r;};
  unordered_map<u,u>par;vector<u>fr={enc(s0,0,0)},nx;par[fr[0]]=0;int ans=-1;u fin=0;
  for(int t=0;t<=T&&ans<0;t++){for(u q:fr){vector<int>p(k);u r=q;for(int i=k-1;i>=0;i--){p[i]=r%64;r/=64;}int o=r&1;bool ok=true;for(int v:p)if(c[v]!='G')ok=false;if(ok&&(!wn||o)){ans=t;fin=q;break;}}
   if(ans>=0||t==T)break;nx.clear();for(u q:fr){vector<int>p(k),w(k);u r=q;for(int i=k-1;i>=0;i--){p[i]=r%64;r/=64;}int o=r&1,e=r>>1;set<char>h;for(int v:p)h.insert(c[v]);
    function<void(int)>go=[&](int i){if(i==k){set<char>h2=h;u str=0;for(int j=0;j<k;j++){h2.insert(c[w[j]]);if(w[j]!=p[j])str|=1ull<<w[j];}int e2=e||(bells&&(str&bells)==bells);int o2=o;for(int j=0;j<k;j++){if(w[j]==note)o2=1;if(w[j]!=p[j]){char g=c[w[j]];if(g=='E'&&!e2)return;if(g=='D'&&!(h2.count('a')&&h2.count('b')))return;if((g=='A'||g=='B'||g=='C')&&!h2.count(tolower(g)))return;}}
      u z=enc(w,e2,o2);if(par.emplace(z,q).second)nx.push_back(z);return;}for(int v:nb[p[i]]){w[i]=v;go(i+1);}};go(0);}fr=nx;if(fr.empty())break;}
  cout<<nm<<" K"<<k<<(wn?" +note":"")<<": "<<ans<<" ("<<par.size()<<")\n";}}}}
