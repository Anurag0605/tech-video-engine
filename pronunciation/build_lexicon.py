import json,csv
# term | IPA (en-US) | respelling | domain | test sentence
D="""
Redis|ˈrɛdɪs|RED-iss|database|Put Redis in front of the database.
nginx|ˌɛndʒɪnˈɛks|engine x|devops|nginx proxies the request.
kubectl|ˈkjub kənˌtroʊl|cube control|devops|Run kubectl get pods.
Kubernetes|ˌkubərˈnɛtiz|koo-ber-NET-eez|devops|Kubernetes restarts the pod.
PostgreSQL|ˈpoʊstɡrɛs ˌkju ˈɛl|post-gres Q L|database|PostgreSQL stores the row.
MySQL|ˌmaɪ ˌɛs ˌkju ˈɛl|my S Q L|database|MySQL replicates writes.
SQL|ˈsikwəl|sequel|database|Write a SQL query.
NoSQL|ˌnoʊ ˈsikwəl|no sequel|database|A NoSQL store scales out.
SQLite|ˌɛs ˌkju ˈlaɪt|S Q lite|database|SQLite is a single file.
MongoDB|ˈmɑŋɡoʊ ˌdi ˈbi|mongo D B|database|MongoDB stores documents.
Cassandra|kəˈsændrə|kuh-SAN-druh|database|Cassandra partitions data.
DynamoDB|ˈdaɪnəmoʊ ˌdi ˈbi|dynamo D B|database|DynamoDB has a partition key.
Elasticsearch|ɪˈlæstɪk ˌsɝtʃ|elastic search|database|Elasticsearch builds an index.
ACID|ˈæsɪd|acid|database|The database is ACID compliant.
OLTP|ˌoʊ ˌɛl ˌti ˈpi|O L T P|database|This is an OLTP workload.
sharding|ˈʃɑrdɪŋ|SHAR-ding|database|Sharding splits the table.
idempotent|ˌaɪdɛmˈpoʊtənt|eye-dem-POH-tent|programming|Make the retry idempotent.
mutex|ˈmjuˌtɛks|MEW-tex|programming|Lock the mutex first.
daemon|ˈdimən|DEE-mun|programming|The daemon runs in the background.
char|ˈtʃɑr|char|programming|A char is one byte.
tuple|ˈtupəl|TOO-pul|programming|The function returns a tuple.
regex|ˈrɛdʒˌɛks|REJ-ex|programming|The regex matches digits.
GUI|ˈɡui|gooey|programming|The GUI froze.
CLI|ˌsi ˌɛl ˈaɪ|C L I|programming|Use the CLI.
API|ˌeɪ ˌpi ˈaɪ|A P I|programming|The API returns data.
SDK|ˌɛs ˌdi ˈkeɪ|S D K|programming|Install the SDK.
IDE|ˌaɪ ˌdi ˈi|I D E|programming|Open your IDE.
JSON|ˈdʒeɪsən|JAY-son|programming|Parse the JSON body.
YAML|ˈjæməl|YAM-ul|programming|Edit the YAML file.
TOML|ˈtɑməl|TOM-ul|programming|The config is TOML.
XML|ˌɛks ˌɛm ˈɛl|X M L|programming|The feed is XML.
OAuth|ˈoʊˌɔθ|oh auth|security|Sign in with OAuth.
JWT|ˌdʒeɪ ˌdʌbəlju ˈti|J W T|security|The JWT expired.
TypeScript|ˈtaɪpˌskrɪpt|type script|programming|TypeScript checks types.
Django|ˈdʒæŋɡoʊ|JANG-go|programming|Django renders the page.
PyPI|ˌpaɪ ˌpi ˈaɪ|pie P I|programming|Publish it to PyPI.
NumPy|ˈnʌmˌpaɪ|num pie|programming|NumPy multiplies arrays.
SciPy|ˈsaɪˌpaɪ|sigh pie|programming|SciPy solves it.
Vue|ˈvju|view|programming|Vue updates the DOM.
Vite|ˈvit|veet|programming|Vite starts instantly.
Deno|ˈdinoʊ|DEE-no|programming|Deno runs TypeScript.
GraphQL|ˈɡræf ˌkju ˈɛl|graph Q L|programming|GraphQL fetches exact fields.
gRPC|ˌdʒi ˌɑr ˌpi ˈsi|G R P C|networking|Services talk over gRPC.
HTTP|ˌeɪtʃ ˌti ˌti ˈpi|H T T P|networking|HTTP is stateless.
HTTPS|ˌeɪtʃ ˌti ˌti ˌpi ˈɛs|H T T P S|networking|Always use HTTPS.
TCP|ˌti ˌsi ˈpi|T C P|networking|TCP guarantees order.
UDP|ˌju ˌdi ˈpi|U D P|networking|UDP drops packets.
DNS|ˌdi ˌɛn ˈɛs|D N S|networking|DNS resolves the name.
QUIC|ˈkwɪk|quick|networking|QUIC runs over UDP.
CIDR|ˈsaɪdər|cider|networking|Set the CIDR block.
NAT|ˈnæt|nat|networking|NAT rewrites addresses.
Wi-Fi|ˈwaɪˌfaɪ|why fie|networking|The Wi-Fi dropped.
IPv6|ˌaɪ ˌpi ˌvi ˈsɪks|I P v six|networking|Enable IPv6.
WebSocket|ˈwɛbˌsɑkɪt|web socket|networking|Open a WebSocket.
latency|ˈleɪtənsi|LAY-ten-see|networking|Latency doubled.
CDN|ˌsi ˌdi ˈɛn|C D N|cloud|The CDN caches images.
AWS|ˌeɪ ˌdʌbəlju ˈɛs|A W S|cloud|Deploy to AWS.
Azure|ˈæʒər|AZH-er|cloud|Azure hosts the app.
EC2|ˌi ˌsi ˈtu|E C two|cloud|Start an EC2 instance.
S3|ˌɛs ˈθri|S three|cloud|Upload it to S3.
IAM|ˌaɪ ˌeɪ ˈɛm|I A M|cloud|Check the IAM policy.
SaaS|ˈsæs|sass|cloud|It is a SaaS product.
Terraform|ˈtɛrəˌfɔrm|TERRA-form|devops|Terraform plans changes.
Ansible|ˈænsəbəl|AN-suh-bul|devops|Ansible configures servers.
Grafana|ɡrəˈfɑnə|gruh-FAH-nuh|devops|Grafana shows the graph.
Prometheus|prəˈmiθiəs|pro-MEE-thee-us|devops|Prometheus scrapes metrics.
Istio|ˈɪstioʊ|ISS-tee-oh|devops|Istio secures the mesh.
etcd|ˌɛtsiˈdi|et-see-dee|devops|etcd stores cluster state.
Helm|ˈhɛlm|helm|devops|Helm installs the chart.
CI/CD|ˌsi ˌaɪ ˌsi ˈdi|C I C D|devops|The CI/CD pipeline failed.
DevOps|ˈdɛvˌɑps|dev ops|devops|DevOps owns deploys.
Kafka|ˈkɑfkə|KAHF-kuh|devops|Kafka keeps the log.
RabbitMQ|ˈræbɪt ˌɛm ˈkju|rabbit M Q|devops|RabbitMQ queues jobs.
Linux|ˈlɪnəks|LIN-ux|devops|Linux schedules threads.
sudo|ˈsuˌdu|SUE-doo|devops|Run it with sudo.
chmod|ˈtʃeɪndʒ ˌmoʊd|change mode|devops|Use chmod on the script.
Ubuntu|ʊˈbʊntu|oo-BOON-too|devops|Ubuntu ships updates.
LLM|ˌɛl ˌɛl ˈɛm|L L M|ai|The LLM answers.
GPT|ˌdʒi ˌpi ˈti|G P T|ai|GPT generates text.
RAG|ˈræɡ|rag|ai|RAG retrieves documents.
LoRA|ˈlɔrə|LOR-uh|ai|Train a LoRA adapter.
GAN|ˈɡæn|gan|ai|A GAN has two networks.
CUDA|ˈkudə|KOO-duh|ai|CUDA runs on the GPU.
PyTorch|ˈpaɪˌtɔrtʃ|pie torch|ai|PyTorch builds the graph.
LLaMA|ˈlɑmə|LAH-muh|ai|LLaMA is an open model.
Qwen|ˈtʃwɛn|chwen|ai|Qwen handles code.
Anthropic|ænˈθrɑpɪk|an-THROP-ik|ai|Anthropic makes Claude.
softmax|ˈsɔftˌmæks|soft max|ai|Apply softmax.
ReLU|ˈrɛlu|REL-oo|ai|ReLU zeroes negatives.
XSS|ˌɛks ˌɛs ˈɛs|X S S|security|XSS injects scripts.
CSRF|ˌsi ˌɛs ˌɑr ˈɛf|C S R F|security|Add a CSRF token.
DDoS|ˈdiˌdɑs|DEE-doss|security|A DDoS flooded us.
SIEM|ˈsim|sim|security|The SIEM raised an alert.
CVE|ˌsi ˌvi ˈi|C V E|security|Patch that CVE.
SSH|ˌɛs ˌɛs ˈeɪtʃ|S S H|security|Connect over SSH.
TLS|ˌti ˌɛl ˈɛs|T L S|security|TLS encrypts traffic.
GPU|ˌdʒi ˌpi ˈju|G P U|hardware|The GPU is busy.
NVMe|ˌɛn ˌvi ˌɛm ˈi|N V M E|hardware|NVMe is fast storage.
SRAM|ˈɛsˌræm|S ram|hardware|The cache uses SRAM.
FPGA|ˌɛf ˌpi ˌdʒi ˈeɪ|F P G A|hardware|Program the FPGA.
RISC-V|ˌrɪsk ˈfaɪv|risk five|hardware|The chip uses RISC-V.
ASIC|ˈeɪsɪk|AY-sik|hardware|An ASIC does one job.
GHz|ˈɡɪɡəˌhɝts|gigahertz|hardware|It runs at 3 GHz.
Euler|ˈɔɪlər|OY-ler|math|Euler's formula links them.
Dijkstra|ˈdaɪkstrə|DIKE-struh|math|Dijkstra finds shortest paths.
Fourier|ˈfʊriˌeɪ|FOOR-ee-ay|math|Take the Fourier transform.
Bayesian|ˈbeɪziən|BAY-zee-un|math|Use a Bayesian update.
Poisson|pwɑˈsɑn|pwah-SON|math|Arrivals are Poisson.
asymptotic|ˌæsɪmpˈtɑtɪk|as-imp-TOT-ik|math|Look at asymptotic cost.
"""
SRC={"Redis":"https://selfh.st/post/software-mispronounce/","nginx":"https://selfh.st/post/software-mispronounce/","kubectl":"https://selfh.st/post/software-mispronounce/"}
CI={"cache":None}
entries=[]
for line in D.strip().splitlines():
    t,ipa,say,dom,ctx=line.split("|")
    entries.append(dict(term=t,ipa=ipa,say=say,domain=dom,locale="en-US",context=ctx,
      source=SRC.get(t,"draft"),status="sourced" if t in SRC else "proposed"))
json.dump(entries,open("lexicon.json","w"),ensure_ascii=False,indent=1)
with open("test_cases.csv","w",newline="") as f:
    w=csv.writer(f); w.writerow(["id","word","expected_ipa","context","source","procedure","pass_criteria"])
    for i,e in enumerate(entries,1):
        w.writerow([f"T{i:03}",e["term"],e["ipa"],e["context"],e["source"],"Synthesize context sentence; run verify.py on the word; listen once","Correct phonemes and stress; native reviewer approves"])
    extra=[("U001","Zyntrix","(unknown)","Deploy Zyntrix today.","none","run prepare()","flagged, build blocked"),
     ("U002","vLLM","(unknown)","Serve it with vLLM.","none","run prepare()","flagged, build blocked"),
     ("C001","record","verb","Please {{record|verb}} it.","draft","run prepare()","verb IPA applied"),
     ("C002","record","noun","One {{record|noun}} changed.","draft","run prepare()","noun IPA applied"),
     ("C003","live","adjective","The {{live|adj}} server.","draft","run prepare()","adjective IPA applied"),
     ("C004","read","past","I {{read|past}} it.","draft","run prepare()","past IPA applied")]
    w.writerows(extra)
print(len(entries))
